import { writeAnnotation } from "../annotations";
import { parseAttributes } from "../attributes";
import { ANNOTATION, type Vault } from "../vault";

const ITEM = /^((?:[ \t]*>)+[ \t]?|)(\+|\d+\))[ \t]+(.*)$/gm;
const OWN = new RegExp(ANNOTATION);

/** List items with `+` or `1)` appear one after the other. */
export function renderFragments(text: string, vault: Vault): string {
    let index = 0;
    return text.replace(
        ITEM,
        (_, quote: string, marker: string, content: string) => {
            const mark = OWN.exec(content)?.[0] ?? "";
            const attributes = vault.annotation(mark) ?? parseAttributes("");
            const { classes, others } = attributes;
            if (!classes.includes("fragment")) classes.push("fragment");
            if (!others.has("data-fragment-index")) {
                index++;
                others.set("data-fragment-index", String(index));
            }
            // At the start, it is about the item, whatever else is in it.
            const annotation = vault.keep(
                writeAnnotation("element", attributes),
            );
            const bullet = marker === "+" ? "-" : "1.";
            return `${quote}${bullet} &shy;${annotation}${content.replace(mark, "")}`;
        },
    );
}
