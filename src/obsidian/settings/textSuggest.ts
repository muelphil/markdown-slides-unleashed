import {
    AbstractInputSuggest,
    type App,
    prepareFuzzySearch,
    renderMatches,
} from "obsidian";

/** Suggests values for a text field, which takes others as well. */
export class TextSuggest extends AbstractInputSuggest<string> {
    constructor(
        app: App,
        input: HTMLInputElement,
        private readonly options: () => string[],
        private readonly choose: (value: string) => void,
    ) {
        super(app, input);
    }

    protected getSuggestions(query: string): string[] {
        const search = prepareFuzzySearch(query);
        return this.options()
            .map((option) => ({ option, match: search(option) }))
            .filter(({ match }) => match)
            .sort((a, b) => b.match.score - a.match.score)
            .map(({ option }) => option);
    }

    renderSuggestion(option: string, element: HTMLElement): void {
        const search = prepareFuzzySearch(this.getValue());
        renderMatches(element, option, search(option)?.matches ?? null);
    }

    override selectSuggestion(option: string): void {
        this.setValue(option);
        this.close();
        this.choose(option);
    }
}
