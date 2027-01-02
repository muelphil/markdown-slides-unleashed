module.exports = {
    preset: "ts-jest",
    testEnvironment: "node",
    roots: ["<rootDir>/test"],
    moduleNameMapper: {
        "^obsidian$": "<rootDir>/test/__mocks__/obsidian.ts",
    },
    coverageReporters: ["text-summary", "text"],
};
