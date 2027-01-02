import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

// Changes to files that we ship as they are otherwise. All of them make slides
// change without a delay. An update that changes these places stops the build.

/**
 * Reveal takes the state of every slide away and sets it again on each step,
 * so the browser calculates the styles of all slides anew. With these, a slide
 * gets its state only when it is another one.
 */
const HELPERS = `
function setSlideState(element, state) {
    for (const name of ["past", "present", "future"]) {
        if (element.classList.contains(name) !== (name === state)) {
            element.classList.toggle(name);
        }
    }
}
function setSlideHidden(element, isHidden) {
    for (const [name, value] of [["hidden", ""], ["aria-hidden", "true"]]) {
        if (!isHidden) element.removeAttribute(name);
        else if (element.getAttribute(name) !== value) element.setAttribute(name, value);
    }
}
`;

const REVEAL = [
    ['"use strict";', `"use strict";${HELPERS}`],
    // updateSlides in reveal.js
    [
        't.classList.remove("past"),t.classList.remove("present"),t.classList.remove("future"),t.setAttribute("hidden",""),t.setAttribute("aria-hidden","true"),t.querySelector("section")&&t.classList.add("stack"),n?t.classList.add("present"):e<i?(t.classList.add(a?"future":"past"),A.fragments&&Je(t)):e>i?(t.classList.add(a?"past":"future"),A.fragments&&Ge(t))',
        'setSlideHidden(t,n||e!==i),t.querySelector("section")&&t.classList.add("stack"),n?setSlideState(t,"present"):e<i?(setSlideState(t,a?"future":"past"),A.fragments&&Je(t)):e>i?(setSlideState(t,a?"past":"future"),A.fragments&&Ge(t))',
    ],
    [
        'let e=s[i],t=e.classList.contains("present");e.classList.add("present"),e.removeAttribute("hidden"),e.removeAttribute("aria-hidden"),t||Pe(',
        'let e=s[i];setSlideState(e,"present"),setSlideHidden(e,!1),n||Pe(',
    ],
    // update in controllers/backgrounds.js
    [
        'i.classList.remove("past","present","future"),s<a.h?i.classList.add(r):s>a.h?i.classList.add(o):(i.classList.add("present"),n=i)',
        'setSlideState(i,s<a.h?r:s>a.h?o:"present"),s===a.h&&(n=i)',
    ],
    [
        'e.classList.remove("past","present","future");const i="number"==typeof a.v?a.v:0;t<i?e.classList.add("past"):t>i?e.classList.add("future"):(e.classList.add("present"),s===a.h&&(n=e))',
        'const i="number"==typeof a.v?a.v:0;setSlideState(e,t<i?"past":t>i?"future":"present"),t===i&&s===a.h&&(n=e)',
    ],
    // The text for screen readers needs the styles of all elements of a slide.
    // These are there after the slide was painted.
    ["requestAnimationFrame((()=>{Ee(Se(v))})),ge.update()", "setTimeout((()=>{Ee(Se(v))}),100),ge.update()"],
];

/** Charts were empty for half a second, for a transition that may not exist. */
const CHART = [
    [
        /function recreateChart\(canvas\) \{[\s\S]*?\r?\n\t\}/,
        "function recreateChart(canvas) {\n\t\tcanvas.chart.reset();\n\t\tcanvas.chart.update();\n\t}",
    ],
];

function patch(name, target, patches) {
    let code = readFileSync(`node_modules/${name}`, "utf-8");
    for (const [before, after] of patches) {
        if (code.split(before).length !== 2) {
            throw new Error(`${name} has changed. Look at patchReveal.mjs: ${String(before).slice(0, 80)}`);
        }
        code = code.replace(before, () => after);
    }
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, code);
}

export function patchReveal(dir) {
    patch("reveal.js/dist/reveal.js", `${dir}/dist/reveal.js`, REVEAL);
    patch("reveal.js-plugins/chart/plugin.js", `${dir}/plugin/chart/plugin.js`, CHART);
}
