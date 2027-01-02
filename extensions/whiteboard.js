// Draw on slides, or on whiteboards behind them. Drawings belong to a slide and
// are kept as lines, so they are sharp at every size, also in a PDF. The speaker
// view can draw, too: each window tells the other what changes.
module.exports = {
    name: "Whiteboard",
    description:
        "Press W for a whiteboard, or D to draw on the slide. Each slide has its own.",

    settings: [
        {
            id: "background",
            name: "Background",
            type: "dropdown",
            default: "white",
            options: { white: "White", black: "Black" },
        },
        {
            id: "pattern",
            name: "Pattern",
            type: "dropdown",
            default: "dots",
            options: { dots: "Dots", grid: "Grid", none: "None" },
        },
        {
            id: "save",
            name: "Keep drawings",
            description:
                "In a file next to the deck, “Deck.slides.json”. Exports and PDFs contain them. When this is off, they are gone once the window closes.",
            type: "toggle",
            default: true,
        },
    ],

    stores: ({ save }) => save !== false,

    speaker: true,

    browser(context) {
        const { deck, options, slides, printing, data, save } = context;
        const root = deck.getRevealElement();
        const { width, height } = deck.getConfig();
        /** Sizes are for a slide that is 1600 wide. */
        const unit = width / 1600;
        const dark = options.background === "black";
        const COLORS = {
            black: "#1f2328",
            white: "#ffffff",
            red: "#e5484d",
            blue: "#2f7bf6",
            green: "#2fa56a",
            amber: "#f5a623",
        };
        /** `ink` is from drawings of earlier versions. */
        const colorOf = (name) =>
            COLORS[name === "ink" ? (dark ? "white" : "black") : name] ?? name;
        const WIDTHS = [4, 8, 16];

        // ---- Drawings: { [slide]: { ink: strokes, boards: [strokes] } }

        const drawings = { ...data };
        const keys = nameSlides();
        const keyOf = (slide) => keys.get(Number(slide?.dataset.seIndex));
        const drawingOf = (key) => drawings[key] ?? { ink: [], boards: [] };

        /** By headings, so drawings stay with a slide when others are added. */
        function nameSlides() {
            const counts = new Map();
            return new Map(
                slides.map(({ index, headings }) => {
                    const path = headings.map(({ title }) => title).join(" / ");
                    const count = (counts.get(path) ?? 0) + 1;
                    counts.set(path, count);
                    return [index, `${path} #${count}`];
                }),
            );
        }

        function svg(name, attributes = {}) {
            const element = document.createElementNS(
                "http://www.w3.org/2000/svg",
                name,
            );
            for (const [key, value] of Object.entries(attributes)) {
                element.setAttribute(key, value);
            }
            return element;
        }

        /** A smooth line through [x, y, x, y, …]. */
        function pathOf(points) {
            const [x, y] = points;
            if (points.length < 4) return `M${x} ${y}h0.01`;
            let path = `M${x} ${y}`;
            for (let i = 2; i < points.length - 2; i += 2) {
                const [cx, cy, nx, ny] = points.slice(i, i + 4);
                path += `Q${cx} ${cy} ${(cx + nx) / 2} ${(cy + ny) / 2}`;
            }
            return `${path}L${points.at(-2)} ${points.at(-1)}`;
        }

        function drawStroke({ color, size, marker, points }) {
            return svg("path", {
                d: pathOf(points),
                stroke: colorOf(color),
                "stroke-width": size * unit,
                ...(marker ? { opacity: 0.35 } : {}),
            });
        }

        function drawPattern(id) {
            const step = 40 * unit;
            const fill = dark ? "#16181b" : "#ffffff";
            const mark = dark ? "#4b5058" : "#c3c8ce";
            const pattern = svg("pattern", {
                id,
                width: step,
                height: step,
                patternUnits: "userSpaceOnUse",
            });
            if (options.pattern === "grid") {
                pattern.append(
                    svg("path", {
                        d: `M${step} 0H0V${step}`,
                        fill: "none",
                        stroke: dark ? "#2b2f35" : "#e3e6e9",
                        "stroke-width": 1.5 * unit,
                    }),
                );
            } else if (options.pattern !== "none") {
                const [cx, cy, r] = [step / 2, step / 2, 2 * unit];
                pattern.append(svg("circle", { cx, cy, r, fill: mark }));
            }
            // Wide enough for screens of any shape.
            const area = {
                x: -2 * width,
                y: -2 * height,
                width: 5 * width,
                height: 5 * height,
            };
            return [
                pattern,
                svg("rect", { ...area, fill }),
                svg("rect", { ...area, fill: `url(#${id})` }),
            ];
        }

        function createCanvas() {
            return svg("svg", {
                class: "wb-canvas",
                viewBox: `0 0 ${width} ${height}`,
            });
        }

        // ---- Paper: drawings on their slides, and a page for each board

        if (printing) {
            let sheets = 0;
            const print = () => {
                const pages = [...document.querySelectorAll(".pdf-page")];
                let last = null;
                const finish = () => {
                    if (last) addBoards(last);
                };
                for (const page of pages) {
                    const slide = page.querySelector("section[data-se-index]");
                    const key = keyOf(slide);
                    if (last && last.key !== key) finish();
                    last = { page, key };
                    const { ink } = drawingOf(key);
                    if (ink.length === 0) continue;
                    const canvas = createCanvas();
                    canvas.append(...ink.map(drawStroke));
                    page.append(place(canvas));
                }
                finish();
            };
            const place = (canvas) => {
                const { margin } = deck.getConfig();
                // In pixels, because Chrome misplaces percentages in print.
                Object.assign(canvas.style, {
                    left: `${(width * margin) / 2}px`,
                    top: `${(height * margin) / 2}px`,
                    width: `${width}px`,
                    height: `${height}px`,
                });
                return canvas;
            };
            const addBoards = ({ page, key }) => {
                let previous = page;
                for (const strokes of drawingOf(key).boards) {
                    const sheet = page.cloneNode(false);
                    const canvas = createCanvas();
                    canvas.append(
                        ...drawPattern(`wb-${++sheets}`),
                        ...strokes.map(drawStroke),
                    );
                    sheet.append(place(canvas));
                    previous.after(sheet);
                    previous = sheet;
                }
            };
            if (document.querySelector(".pdf-page")) print();
            else deck.on("pdf-ready", print);
            return;
        }

        // ---- Screen

        /** null, "slide" or "board" */
        let mode = null;
        /** Somebody draws in the other window, and this one shows it. */
        let isWatching = false;
        let page = 0;
        let tool = "pen";
        /** null is black or white, whichever shows up on the slide. */
        let picked = null;
        let size = WIDTHS[0];
        let undone = [];
        const done = [];
        /** The line that is being drawn in the other window. */
        let ghost = null;

        /** Light text means that the slide is dark. */
        function isSlideDark() {
            const slide = deck.getCurrentSlide();
            const text = "h1, h2, h3, h4, [role=heading], p, li";
            const { color } = getComputedStyle(
                slide.querySelector(text) ?? slide,
            );
            const [r, g, b] = (color.match(/[\d.]+/g) ?? []).map(Number);
            return r * 0.3 + g * 0.59 + b * 0.11 > 140;
        }

        function currentColor() {
            const onDark = mode === "board" ? dark : isSlideDark();
            const visible = onDark ? "white" : "black";
            // The opposite cannot be seen on a board at all.
            const isLost =
                mode === "board" && picked === (onDark ? "black" : "white");
            return isLost ? visible : (picked ?? visible);
        }

        const layer = document.createElement("div");
        layer.className = "wb";
        // Reveal would change the slide.
        layer.setAttribute("data-prevent-swipe", "");
        const canvas = createCanvas();
        const paper = svg("g");
        paper.append(...drawPattern("wb-pattern"));
        const lines = svg("g");
        canvas.append(paper, lines);
        layer.append(canvas);
        root.append(layer);

        const key = () => keyOf(deck.getCurrentSlide());
        const strokes = () => {
            const { ink, boards } = drawingOf(key());
            return mode === "board" ? (boards[page] ?? []) : ink;
        };

        function change(next) {
            done.push({ key: key(), before: drawingOf(key()), page });
            undone = [];
            const { ink, boards } = drawingOf(key());
            store(
                key(),
                mode === "board"
                    ? {
                          ink,
                          boards: Object.assign([...boards], { [page]: next }),
                      }
                    : { ink: next, boards },
                "draw",
            );
        }

        /** Here and in the other window. `kind` is for its list of steps. */
        function store(name, drawing, kind) {
            preview = null;
            context.send({ change: { name, drawing, kind, page } });
            put(name, drawing);
        }

        function put(name, drawing) {
            drawings[name] = drawing;
            // Pages without a drawing are not worth keeping.
            const kept = Object.entries(drawings).flatMap(
                ([name, { ink, boards }]) => {
                    const filled = boards.filter((board) => board.length > 0);
                    return ink.length + filled.length > 0
                        ? [[name, { ink, boards: filled }]]
                        : [];
                },
            );
            save(kept.length > 0 ? Object.fromEntries(kept) : null);
            render();
        }

        function step(kind) {
            const entry = takeStep(kind);
            if (!entry) return;
            if (entry.key === key()) page = entry.page;
            store(entry.key, entry.before, kind);
        }

        /** The step to go back to. From there, the other way is open. */
        function takeStep(kind) {
            const [from, to] =
                kind === "undo" ? [done, undone] : [undone, done];
            const entry = from.pop();
            if (entry) to.push({ ...entry, before: drawingOf(entry.key) });
            return entry;
        }

        function render() {
            const { boards } = drawingOf(key());
            const pages = Math.max(boards.length, 1);
            page = Math.min(page, pages - 1);
            paper.style.display = mode === "board" ? "" : "none";
            lines.replaceChildren(...strokes().map(drawStroke));
            ghost = null;
            const count = boards.filter((board) => board.length > 0).length;
            open.board?.classList.toggle("wb-has-content", count > 0);
            tools.update({ pages, isEmpty: strokes().length === 0 });
        }

        /** The canvas is exactly over the slide, also when it is scaled. */
        function arrange() {
            const outer = root.getBoundingClientRect();
            const box = deck.getSlidesElement().getBoundingClientRect();
            Object.assign(canvas.style, {
                left: `${box.left - outer.left}px`,
                top: `${box.top - outer.top}px`,
                width: `${box.width}px`,
                height: `${box.height}px`,
            });
            tools.fit();
        }

        function setMode(next) {
            show(mode === next ? null : next, false);
            shareView();
        }

        function show(next, isElsewhere) {
            mode = next;
            isWatching = isElsewhere && mode !== null;
            const isDrawing = mode !== null && !isWatching;
            layer.dataset.mode = isWatching ? "watch" : (mode ?? "");
            // Others, such as the laser pointer, wait until this is over.
            root.classList.toggle("se-drawing", isDrawing);
            context.fill(isDrawing);
            open.slide?.setAttribute("aria-pressed", String(mode === "slide"));
            open.board?.setAttribute("aria-pressed", String(mode === "board"));
            arrange();
            render();
        }

        // ---- The same in the presentation and in the speaker view

        const shareView = () => context.send({ view: { mode, page } });

        /** What changes with every movement goes out once for each frame. */
        let preview = null;
        function sharePreview(part) {
            if (!preview) {
                requestAnimationFrame(() => {
                    if (preview) context.send({ preview });
                    preview = null;
                });
            }
            preview = { name: key(), mode, page, ...part };
        }

        const receive = {
            /** The other window has just opened. */
            hello: () =>
                context.send({
                    drawings,
                    ...(mode && { view: { mode, page } }),
                }),
            drawings(all) {
                for (const name of Object.keys(drawings)) delete drawings[name];
                Object.assign(drawings, all);
                render();
            },
            change({ name, drawing, kind, page: place }) {
                if (kind === "draw") {
                    done.push({
                        key: name,
                        before: drawingOf(name),
                        page: place,
                    });
                    undone = [];
                } else if (kind) takeStep(kind);
                if (name === key()) page = place;
                put(name, drawing);
            },
            view(view) {
                page = view.page;
                if (view.mode !== mode || !isWatching) show(view.mode, true);
                else render();
            },
            preview({ name, mode: place, page: number, stroke, left }) {
                const isHere =
                    name === key() &&
                    place === mode &&
                    (mode !== "board" || number === page);
                if (!isHere) return;
                if (left) lines.replaceChildren(...left.map(drawStroke));
                else if (ghost) ghost.setAttribute("d", pathOf(stroke.points));
                else {
                    ghost = drawStroke(stroke);
                    lines.append(ghost);
                }
            },
        };
        context.onMessage((message) => {
            for (const [name, value] of Object.entries(message)) {
                receive[name](value);
            }
        });

        // ---- Pen, marker and eraser

        const toSlide = ({ clientX, clientY }) => {
            const box = canvas.getBoundingClientRect();
            const scale = width / box.width;
            const round = (n) => Math.round(n * 10) / 10;
            return [
                round((clientX - box.left) * scale),
                round((clientY - box.top) * scale),
            ];
        };

        function draw(event) {
            const marker = tool === "marker";
            const stroke = {
                color: currentColor(),
                size: marker ? size * 4 : size,
                ...(marker ? { marker } : {}),
                points: toSlide(event),
            };
            const line = drawStroke(stroke);
            lines.append(line);
            return {
                move(events, isStraight) {
                    for (const item of events) {
                        const [x, y] = toSlide(item);
                        const { points } = stroke;
                        const [lastX, lastY] = points.slice(-2);
                        if (isStraight) {
                            stroke.points = [...points.slice(0, 2), x, y];
                        } else if (
                            Math.hypot(x - lastX, y - lastY) >
                            1.5 * unit
                        ) {
                            points.push(x, y);
                        }
                    }
                    line.setAttribute("d", pathOf(stroke.points));
                    sharePreview({ stroke });
                },
                end: () => change([...strokes(), stroke]),
            };
        }

        /** Removes whole lines, as on a tablet. */
        function erase(event) {
            let left = strokes();
            const total = left.length;
            let shown = total;
            let from = toSlide(event);
            const move = (events) => {
                for (const item of events) {
                    const to = toSlide(item);
                    const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
                    // A fast movement has points that are far apart.
                    const steps = Math.ceil(Math.hypot(dx, dy) / (10 * unit));
                    for (let i = 0; i <= steps; i++) {
                        const share = i / (steps || 1);
                        const at = [from[0] + dx * share, from[1] + dy * share];
                        left = left.filter((stroke) => !isNear(stroke, at));
                    }
                    from = to;
                }
                lines.replaceChildren(...left.map(drawStroke));
                if (left.length < shown) sharePreview({ left });
                shown = left.length;
            };
            move([event]);
            return {
                move,
                end: () => {
                    if (left.length < total) change(left);
                },
            };
        }

        function isNear({ points, size }, [x, y]) {
            const reach = (size / 2 + 14) * unit;
            for (let i = 0; i < points.length; i += 2) {
                const [ax, ay, bx = ax, by = ay] = points.slice(i, i + 4);
                const [dx, dy] = [bx - ax, by - ay];
                const length = dx * dx + dy * dy;
                const share = length
                    ? ((x - ax) * dx + (y - ay) * dy) / length
                    : 0;
                const t = Math.min(1, Math.max(0, share));
                if (Math.hypot(x - ax - t * dx, y - ay - t * dy) < reach) {
                    return true;
                }
            }
            return false;
        }

        let action = null;
        let hasPen = false;
        const onDown = (event) => {
            hasPen ||= event.pointerType === "pen";
            // The hand that holds the pen touches the screen as well.
            const isPalm = hasPen && event.pointerType === "touch";
            if (action || isPalm || ![0, 5].includes(event.button)) {
                return;
            }
            event.preventDefault();
            canvas.setPointerCapture(event.pointerId);
            // 5 is the other end of a pen.
            const isEraser = tool === "eraser" || event.button === 5;
            action = {
                id: event.pointerId,
                ...(isEraser ? erase(event) : draw(event)),
            };
        };
        const onMove = (event) => {
            if (event.pointerId !== action?.id) return;
            const events = event.getCoalescedEvents?.() ?? [];
            action.move(events.length > 0 ? events : [event], event.shiftKey);
        };
        const onUp = (event) => {
            if (event.pointerId !== action?.id) return;
            const { end } = action;
            action = null;
            end();
        };
        canvas.addEventListener("pointerdown", onDown);
        canvas.addEventListener("pointermove", onMove);
        canvas.addEventListener("pointerup", onUp);
        canvas.addEventListener("pointercancel", onUp);

        // ---- Tools

        const tools = createTools();
        function createTools() {
            const bar = document.createElement("div");
            bar.className = "wb-tools";
            bar.setAttribute("role", "toolbar");
            bar.setAttribute("aria-label", "Whiteboard");
            const buttons = [];
            const add = (label, content, onClick, isOn) => {
                const button = document.createElement("button");
                button.type = "button";
                button.title = label;
                button.setAttribute("aria-label", label);
                button.append(
                    ...new DOMParser().parseFromString(content, "text/html")
                        .body.childNodes,
                );
                button.addEventListener("click", () => {
                    button.blur();
                    onClick();
                    render();
                    shareView();
                });
                bar.append(button);
                buttons.push({ button, isOn });
                return button;
            };
            const divide = () => bar.append(document.createElement("hr"));
            const icon = (paths) => `<svg viewBox="0 0 24 24">${paths}</svg>`;
            const choose = (name) => () => {
                tool = name;
                layer.dataset.tool = name;
            };
            layer.dataset.tool = tool;

            add(
                "Pen",
                icon(
                    '<path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/><path d="m15 5 4 4"/>',
                ),
                choose("pen"),
                () => tool === "pen",
            );
            add(
                "Marker",
                icon(
                    '<path d="m9 11-6 6v3h9l3-3"/><path d="m22 12-4.6 4.6a2 2 0 0 1-2.8 0l-5.2-5.2a2 2 0 0 1 0-2.8L14 4"/>',
                ),
                choose("marker"),
                () => tool === "marker",
            );
            add(
                "Eraser",
                icon(
                    '<path d="M21 21H8a2 2 0 0 1-1.42-.587l-3.994-3.999a2 2 0 0 1 0-2.828l10-10a2 2 0 0 1 2.829 0l5.999 6a2 2 0 0 1 0 2.828L12.834 21"/><path d="m5.082 11.09 8.828 8.828"/>',
                ),
                choose("eraser"),
                () => tool === "eraser",
            );
            divide();
            for (const [name, value] of Object.entries(COLORS)) {
                add(
                    title(name),
                    `<i style="background: ${value}"></i>`,
                    () => {
                        picked = name;
                        if (tool === "eraser") choose("pen")();
                    },
                    () => currentColor() === name && tool !== "eraser",
                );
            }
            divide();
            WIDTHS.forEach((value, index) => {
                add(
                    ["Thin", "Medium", "Thick"][index],
                    `<b style="width: ${5 + index * 5}px"></b>`,
                    () => {
                        size = value;
                    },
                    () => size === value,
                );
            });
            divide();
            const undo = add(
                "Undo (Ctrl+Z)",
                icon(
                    '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5a5.5 5.5 0 0 1-5.5 5.5H11"/>',
                ),
                () => step("undo"),
            );
            const redo = add(
                "Redo (Ctrl+Y)",
                icon(
                    '<path d="m15 14 5-5-5-5"/><path d="M20 9H9.5A5.5 5.5 0 0 0 4 14.5A5.5 5.5 0 0 0 9.5 20H13"/>',
                ),
                () => step("redo"),
            );
            const clear = add(
                "Clear",
                icon(
                    '<path d="M10 11v6"/><path d="M14 11v6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
                ),
                () => {
                    if (strokes().length > 0) change([]);
                    else removePage();
                },
            );
            const pager = document.createElement("span");
            pager.className = "wb-pages";
            bar.append(pager);
            const previous = add(
                "Previous page",
                icon('<path d="m15 18-6-6 6-6"/>'),
                () => page--,
            );
            const number = document.createElement("output");
            const next = add(
                "Next page",
                icon('<path d="m9 18 6-6-6-6"/>'),
                () => page++,
            );
            const plus = add(
                "New page",
                icon('<path d="M12 5v14M5 12h14"/>'),
                addPage,
            );
            pager.append(
                document.createElement("hr"),
                previous,
                number,
                next,
                plus,
            );
            divide();
            add("Close (Esc)", icon('<path d="M6 6l12 12M18 6L6 18"/>'), () =>
                setMode(mode),
            );
            layer.append(bar);

            /** One line, which gets smaller when the window is narrow. */
            function fit() {
                const space = layer.clientWidth - 28;
                const scale = Math.min(1, space / (bar.offsetWidth || 1));
                bar.style.scale = String(scale);
            }

            return {
                update({ pages, isEmpty }) {
                    bar.style.setProperty("--ink", COLORS[currentColor()]);
                    for (const { button, isOn } of buttons) {
                        if (isOn) button.setAttribute("aria-pressed", isOn());
                    }
                    pager.hidden = mode !== "board";
                    number.textContent = `${page + 1} / ${pages}`;
                    previous.disabled = page === 0;
                    next.disabled = page >= pages - 1;
                    undo.disabled = done.length === 0;
                    redo.disabled = undone.length === 0;
                    const canRemove = mode === "board" && pages > 1;
                    clear.disabled = isEmpty && !canRemove;
                    clear.title =
                        isEmpty && canRemove ? "Remove page" : "Clear";
                    fit();
                },
                fit,
            };
        }

        function title(name) {
            return name[0].toUpperCase() + name.slice(1);
        }

        function addPage() {
            const { ink, boards } = drawingOf(key());
            const next = boards.length > 0 ? [...boards] : [[]];
            page++;
            next.splice(page, 0, []);
            store(key(), { ink, boards: next });
        }

        function removePage() {
            const { ink, boards } = drawingOf(key());
            if (boards.length < 2) return;
            store(key(), { ink, boards: boards.toSpliced(page, 1) });
        }

        const onKeyDown = (event) => {
            if (!mode) return;
            const { key: pressed, ctrlKey, metaKey, shiftKey } = event;
            const letter = pressed.toLowerCase();
            if (pressed === "Escape") setMode(mode);
            else if (!(ctrlKey || metaKey)) return;
            else if (letter === "y" || (letter === "z" && shiftKey)) {
                step("redo");
            } else if (letter === "z") step("undo");
            else return;
            event.preventDefault();
            event.stopPropagation();
        };
        document.addEventListener("keydown", onKeyDown, true);

        const open = {
            slide: context.addButton({
                icon: '<path d="M13 21h8"/><path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/>',
                label: "Draw on the slide",
                key: "D",
                onClick: () => setMode("slide"),
            }),
            board: context.addButton({
                icon: '<path d="M2 3h20"/><path d="M21 3v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V3"/><path d="m7 21 5-5 5 5"/>',
                label: "Whiteboard",
                key: "W",
                onClick: () => setMode("board"),
            }),
        };
        context.onKey("D", "Draw on the slide", () => setMode("slide"));
        context.onKey("W", "Whiteboard", () => setMode("board"));
        context.onSlide(() => {
            page = 0;
            // The other window sees the change of the slide as well.
            if (mode === "board") show(null, false);
            else render();
        });
        deck.on("resize", arrange);
        arrange();
        context.send({ hello: true });

        return () => {
            document.removeEventListener("keydown", onKeyDown, true);
            deck.off("resize", arrange);
            root.classList.remove("se-drawing");
            layer.remove();
        };
    },

    styles: `
        .wb {
            position: absolute;
            inset: 0;
            z-index: 50;
            overflow: hidden;
            pointer-events: none;
        }
        .reveal.overview .wb { display: none; }
        .wb-canvas {
            position: absolute;
            overflow: visible;
            fill: none;
            stroke-linecap: round;
            stroke-linejoin: round;
        }
        .wb:is([data-mode="slide"], [data-mode="board"]) { pointer-events: auto; }
        .wb:is([data-mode="slide"], [data-mode="board"]) .wb-canvas {
            cursor: crosshair;
            pointer-events: auto;
            touch-action: none;
        }
        /* Links on the slide are behind the whiteboard. */
        .wb[data-mode="watch"] { pointer-events: auto; }
        /* Outside of the slide can be drawn on as well. */
        .wb[data-mode="slide"]::before { content: ""; position: absolute; inset: 0; }
        .wb[data-tool="eraser"] .wb-canvas {
            cursor: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='28' height='28'%3E%3Ccircle cx='14' cy='14' r='11' fill='white' fill-opacity='.7' stroke='%23555' stroke-width='1.5'/%3E%3C/svg%3E") 14 14, cell !important;
        }
        .wb-tools {
            position: absolute;
            bottom: calc(14px + var(--se-covered, 0px));
            left: 50%;
            display: flex;
            align-items: center;
            gap: 2px;
            box-sizing: border-box;
            width: max-content;
            padding: 5px 6px;
            border: 1px solid rgb(0 0 0 / 0.08);
            border-radius: 12px;
            background: #fff;
            box-shadow: 0 4px 20px rgb(0 0 0 / 0.18);
            color: #3c4043;
            font: 13px/1 system-ui, sans-serif;
            translate: -50% 0;
            transform-origin: bottom center;
        }
        .wb:not([data-mode="slide"], [data-mode="board"]) .wb-tools { display: none; }
        .wb-tools > * { flex: none; }
        .wb-tools button {
            display: grid;
            place-items: center;
            width: 32px;
            height: 32px;
            padding: 0;
            border: 0;
            border-radius: 8px;
            background: none;
            color: inherit;
            cursor: pointer;
        }
        .wb-tools button:hover { background: #eceef0; }
        .wb-tools button:disabled { opacity: 0.3; pointer-events: none; }
        .wb-tools button[aria-pressed="true"] { background: #dfe8fd; color: #1a56db; }
        .wb-tools svg {
            width: 19px;
            height: 19px;
            fill: none;
            stroke: currentColor;
            stroke-width: 2;
            stroke-linecap: round;
            stroke-linejoin: round;
        }
        .wb-tools i { width: 17px; height: 17px; }
        .wb-tools :is(i, b) {
            border-radius: 50%;
            box-shadow: 0 0 0 1px rgb(0 0 0 / 0.3);
        }
        .wb-tools b { aspect-ratio: 1; background: var(--ink); }
        .wb-tools hr {
            flex: none;
            width: 1px;
            height: 20px;
            margin: 0 5px;
            border: 0;
            background: #dadce0;
        }
        @media (max-width: 1200px) {
            .reveal:has(.wb:is([data-mode="slide"], [data-mode="board"])) .se-toolbar { display: none; }
        }
        .wb-pages { display: flex; align-items: center; gap: 2px; }
        .wb-pages[hidden] { display: none; }
        .wb-pages output { min-width: 34px; text-align: center; white-space: nowrap; }
        .se-toolbar .wb-has-content { position: relative; }
        .se-toolbar .wb-has-content::after {
            content: "";
            position: absolute;
            top: 4px;
            right: 4px;
            width: 7px;
            height: 7px;
            border-radius: 50%;
            background: #2f7bf6;
        }
    `,
};
