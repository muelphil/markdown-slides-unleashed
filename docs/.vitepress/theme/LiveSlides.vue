<script setup>
// A small deck above its Markdown. The part of the current slide stands out.
import { computed, onMounted, ref, watch } from "vue";
import { followDeck } from "./followDeck.js";

const props = defineProps({
    src: String,
    title: String,
    /** First and last line of each slide by its position, such as `3/0`. */
    slides: Object,
});
const frame = ref();
const source = ref();
const { slide, go } = followDeck(frame);
const keys = Object.keys(props.slides);
const position = computed(() => keys.indexOf(slide.value) + 1);

const lines = () => [...(source.value?.querySelectorAll("code .line") ?? [])];
function mark() {
    const [first, last] = props.slides[slide.value] ?? [];
    lines().forEach((line, index) => {
        line.classList.toggle("other-slide", index < first || index > last);
    });
}
/** A click on another part of the Markdown shows its slide. */
function select({ target }) {
    if (keys.length < 2 || !getSelection().isCollapsed) return;
    const line = lines().indexOf(target.closest(".line"));
    const key = keys.find((name) => {
        const [first, last] = props.slides[name];
        return line >= first && line <= last;
    });
    if (key) go(key);
}
if (keys.length > 1) {
    watch(slide, mark);
    onMounted(mark);
}
</script>

<template>
    <div class="live-slides">
        <iframe ref="frame" :src="src" :title="title" loading="lazy" allowfullscreen></iframe>
        <header v-if="keys.length > 1" class="deck-header">
            <span>Markdown</span>
            <span>Slide {{ position }} of {{ keys.length }}</span>
        </header>
        <div ref="source" @click="select"><slot /></div>
    </div>
</template>
