import DefaultTheme from "vitepress/theme";
import { h } from "vue";
import DeckWithSource from "./DeckWithSource.vue";
import LiveSlides from "./LiveSlides.vue";
import "./style.css";

export default {
    extends: DefaultTheme,
    Layout: () =>
        h(DefaultTheme.Layout, null, {
            "home-features-before": () =>
                h("div", { class: "home-deck" }, h(DeckWithSource, { src: "/tour/", file: "Feature Tour.md" })),
        }),
    enhanceApp: ({ app }) => app.component("DeckWithSource", DeckWithSource).component("LiveSlides", LiveSlides),
};
