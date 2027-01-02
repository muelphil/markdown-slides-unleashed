/**
 * Replace each pair of an opening and a closing mark, inner ones first. Marks
 * without a partner stay as they are, because the author is still writing.
 */
export function replacePairs(
    text: string,
    /** The first group is there for an opening mark. */
    pattern: RegExp,
    replace: (opening: RegExpExecArray) => [string, string],
): string {
    const parts: string[] = [];
    const open: { match: RegExpExecArray; part: number }[] = [];
    let cursor = 0;
    for (const match of text.matchAll(pattern)) {
        parts.push(text.slice(cursor, match.index));
        cursor = match.index + match[0].length;
        if (match[1] !== undefined) {
            open.push({ match, part: parts.push(match[0]) - 1 });
            continue;
        }
        const opening = open.pop();
        if (!opening) {
            parts.push(match[0]);
            continue;
        }
        const [start, end] = replace(opening.match);
        parts[opening.part] = start;
        parts.push(end);
    }
    return parts.join("") + text.slice(cursor);
}
