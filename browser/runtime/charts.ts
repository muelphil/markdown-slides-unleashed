/**
 * Charts are drawn on a canvas, where the theme's CSS has no effect. Each one
 * gets the font and the color of the text around it, so that it can be read on
 * dark slides and on slides with another theme.
 */
export function styleCharts(root: HTMLElement): void {
    const { Chart } = window;
    if (!Chart) return;
    const { defaults, helpers } = Chart;
    const size = Number.parseFloat(getComputedStyle(root).fontSize) * 0.75;
    defaults.font.size = size;
    const { pointLabels, ticks } = defaults.scales.radialLinear;
    pointLabels.font = { size };
    // White boxes behind the numbers
    ticks.showLabelBackdrop = false;

    const adapt = (canvas: HTMLCanvasElement) => {
        const style = getComputedStyle(canvas);
        defaults.color = style.color;
        defaults.font.family = style.fontFamily;
        defaults.borderColor = helpers
            .color(style.color)
            .alpha(0.2)
            .rgbString();
        defaults.elements.arc.borderColor =
            style.getPropertyValue("--r-background-color").trim() || "#fff";
    };
    // All charts share these defaults, and read them at any of these moments.
    window.Chart = class extends Chart {
        constructor(
            context: CanvasRenderingContext2D | HTMLCanvasElement,
            config: object,
        ) {
            adapt("canvas" in context ? context.canvas : context);
            super(context, config);
        }
        override update(mode?: string): void {
            adapt(this.canvas);
            super.update(mode);
        }
        override draw(): void {
            adapt(this.canvas);
            super.draw();
        }
    };
}
