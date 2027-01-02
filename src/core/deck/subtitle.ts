import { blank, codeRanges } from "../syntax/ranges";

const HEADING = /^ {0,3}#{1,6}[ \t]/;
const COMMENT = /^[ \t]*<!--[\s\S]*-->[ \t]*$/;
/** Lists, quotes, tables, pictures, formulas, rules and blocks of HTML. */
const NO_TEXT =
    /^(?: {4}|\t)|^ {0,3}(?:[-+*][ \t]|\d+[.)][ \t]|[>|]|:::|\$\$|%%|\[\^|={2,}|[-*_]{3,}[ \t]*$|`{3}|~{3}|<(?!\/?(?:a|abbr|b|br|code|em|i|kbd|mark|q|s|small|span|strong|sub|sup|u)\b))|!\[/;

/**
 * Take the text at the start of a title slide as the subtitle. It ends at
 * everything that is more than text, which stays where the theme puts it.
 */
export function takeSubtitle(content: string): {
    subtitle: string;
    rest: string;
} {
    const lines = content.split(/\r?\n/);
    const masked = blank(content, codeRanges(content)).split(/\r?\n/);
    const taken: string[] = [];
    const left: string[] = [];
    let paragraph: string[] = [];
    let cursor = 0;
    /** What belongs to the paragraph, unless it turns out to be a title. */
    const finish = () => {
        taken.push(...paragraph);
        paragraph = [];
    };
    for (; cursor < lines.length; cursor++) {
        const line = lines[cursor];
        if (line.trim() === "") {
            finish();
            (taken.length > 0 ? taken : left).push(line);
        } else if (HEADING.test(line)) {
            finish();
            left.push(line);
        } else if (COMMENT.test(line)) {
            (paragraph.length > 0 ? paragraph : left).push(line);
        } else if (NO_TEXT.test(line) || !masked[cursor].trim()) {
            break;
        } else paragraph.push(line);
    }
    // `Title` above `=====` or `-----` is a heading.
    const isHeading = /^ {0,3}(?:=+|-+)[ \t]*$/.test(lines[cursor] ?? "");
    if (isHeading) left.push(...paragraph);
    else finish();
    return {
        subtitle: taken.join("\n").trim(),
        rest: [...left, ...lines.slice(cursor)].join("\n").trim(),
    };
}
