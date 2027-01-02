import {
    checkAssetsDirectory,
    DEFAULT_SETTINGS,
    readSettings,
    toolbarPlace,
} from "../src/settings";

test("checkAssetsDirectory > rejects an empty value", () => {
    expect(checkAssetsDirectory("")).not.toBeNull();
});

test.each(["css", "dist", "plugin"])(
    "checkAssetsDirectory > rejects reserved name %s",
    (name) => {
        expect(checkAssetsDirectory(name)).not.toBeNull();
    },
);

test("checkAssetsDirectory > accepts a normal folder name", () => {
    expect(checkAssetsDirectory("assets")).toBeNull();
});

test("checkAssetsDirectory > reserved-name check is case-sensitive, so a differently-cased name is accepted", () => {
    expect(checkAssetsDirectory("Css")).toBeNull();
});

test("readSettings > a new installation gets the default", () => {
    const settings = readSettings(null);

    expect(settings.assetsDirectory).toBe(DEFAULT_SETTINGS.assetsDirectory);
});

test("readSettings > empty saved assetsDirectory migrates to the default", () => {
    const settings = readSettings({
        assetsDirectory: "",
    });

    expect(settings.assetsDirectory).toBe(DEFAULT_SETTINGS.assetsDirectory);
});

test("readSettings > explicit non-empty assetsDirectory is left unchanged", () => {
    const settings = readSettings({
        assetsDirectory: "myassets",
    });

    expect(settings.assetsDirectory).toBe("myassets");
});

test.each([
    [true, "bottomleft"],
    [false, "none"],
    ["topright", "topright"],
])("readSettings > buttons that were %s are in %s", (toolbar, place) => {
    const saved = { toolbar } as Parameters<typeof readSettings>[0];
    expect(readSettings(saved).toolbar).toBe(place);
});

test.each([
    [undefined, true],
    ["inPreview", true],
    ["never", false],
    [false, false],
])("readSettings > suggestions that were %s are %s", (autoComplete, isOn) => {
    expect(readSettings({ autoComplete }).autoComplete).toBe(isOn);
});

test("toolbarPlace > a deck can move and hide the buttons", () => {
    expect(toolbarPlace(undefined)).toBe("bottomleft");
    expect(toolbarPlace("Top right")).toBe("topright");
    expect(toolbarPlace(false)).toBeNull();
});
