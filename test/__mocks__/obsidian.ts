// Only as much of Obsidian as the modules under test need to be loaded.
export { parse as parseYaml } from "yaml";

export class FileSystemAdapter {
    getBasePath = () => "";
}
export class ItemView {}
export class MarkdownView {}

export const editorInfoField = {};
export const Platform = { resourcePathPrefix: "app://local/" };
export const debounce = (run: unknown) => run;
