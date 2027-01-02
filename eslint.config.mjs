// Obsidian's rules for plugins, as its directory checks them.

import tsparser from "@typescript-eslint/parser";
import { defineConfig, globalIgnores } from "eslint/config";
import obsidianmd from "eslint-plugin-obsidianmd";
import globals from "globals";

export default defineConfig([
    globalIgnores([
        "browser/build/",
        "browser/test/",
        "build/",
        "docs/",
        "test/",
        "**/*.js",
        "*.mjs",
        "package.json",
    ]),
    ...obsidianmd.configs.recommended,
    {
        files: ["src/**/*.ts", "browser/**/*.ts"],
        languageOptions: {
            parser: tsparser,
            parserOptions: {
                // As strict as the check of the Obsidian directory.
                project: "./tsconfig.eslint.json",
            },
            globals: { ...globals.node, ...globals.browser },
        },
        rules: {
            "obsidianmd/ui/sentence-case": [
                "warn",
                {
                    brands: [
                        "Slides Unleashed",
                        "reveal.js",
                        "Markdown",
                        "Obsidian",
                    ],
                    acronyms: ["CSS", "HTML", "Q"],
                    ignoreWords: [
                        "localhost",
                        "none",
                        "fade",
                        "slide",
                        "convex",
                        "concave",
                        "zoom",
                        "slow",
                        "default",
                        "fast",
                        "black",
                        "zenburn",
                        "progress",
                    ],
                },
            ],
        },
    },
    {
        // Runs in the page of the slides, without what Obsidian adds.
        files: ["browser/**/*.ts"],
        rules: {
            "obsidianmd/prefer-active-doc": "off",
            "obsidianmd/prefer-create-el": "off",
        },
    },
]);
