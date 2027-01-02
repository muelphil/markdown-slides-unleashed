import { drawChart, engine, slideOptions } from "./slides";

test("classes of blocks also work on grids of the new notation", () => {
    const grid = (attributes: string) =>
        engine().process(
            `<grid drag="40 30" drop="5 20" ${attributes}>a</grid>`,
            slideOptions({ enableDrop: false }),
        );
    expect(grid('data-se-grid="" class="card"')).toContain(
        'class="card block"',
    );
    expect(grid('data-se-grid=""')).toContain('class=""');
    expect(grid('class="card"')).toContain('class="card"');
});

test("charts can be made smaller", () => {
    const styleOf = (more: string) =>
        /style="([^"]*)"/.exec(
            drawChart(`type: bar\nlabels: [a]\nseries: []\n${more}`) ?? "",
        )?.[1];
    expect(styleOf("")).toBe("");
    expect(styleOf("height: 420")).toBe("max-height:420px");
    expect(styleOf("width: 60%\nheight: 300px")).toBe(
        "max-width:60%;max-height:300px",
    );
    expect(styleOf('width: "1;color:red"')).toBe("");
});
