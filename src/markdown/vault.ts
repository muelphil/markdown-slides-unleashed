import type { Attributes } from "./attributes";

interface Kept {
    text: string;
    /** Of an annotation. */
    attributes?: Attributes;
}

const MARK = /[\uE000\uE001](\d+)\uE002/g;
/** Pattern of a place with an annotation. */
export const ANNOTATION = "\uE001\\d+\uE002";

/** Puts text aside, so that no step changes it, and back in the end. */
export class Vault {
    private readonly kept: Kept[] = [];

    keep(text: string, attributes?: Attributes): string {
        const index = this.kept.push({ text, attributes }) - 1;
        return `${attributes ? "\uE001" : "\uE000"}${index}\uE002`;
    }

    annotation(mark: string | undefined): Attributes | undefined {
        return this.kept[Number(mark?.slice(1, -1))]?.attributes;
    }

    /** Something kept can contain what was kept before it. */
    restore(text: string): string {
        if (this.kept.length === 0) return text;
        return text.replace(MARK, (_, index: string) =>
            this.restore(this.kept[Number(index)].text),
        );
    }
}
