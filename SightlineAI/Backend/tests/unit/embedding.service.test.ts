import { describe, expect, it, vi } from "vitest";

// A plain array is used instead of vi.fn(), because the constructor runs
// when the service module is imported. Vitest clears vi.fn() history
// before each test, which would erase that call, but it never touches
// a plain array.
const mocks = vi.hoisted(() => ({
    constructorCalls: [] as any[],
}));

vi.mock("../../src/config/env.js", () => ({
    env: {
        GOOGLE_API_KEY: "test-google-api-key",
    },
}));

vi.mock("@langchain/google-genai", () => ({
    GoogleGenerativeAIEmbeddings: class {
        constructor(config: any) {
            mocks.constructorCalls.push(config);
        }
    },
}));

import { embeddings } from "../../src/services/embedding.service.js";


describe("embedding.service", () => {

    it("should initialize GoogleGenerativeAIEmbeddings", () => {

        expect(mocks.constructorCalls).toHaveLength(1);

    });


    it("should use the configured embedding model and API key", () => {

        expect(mocks.constructorCalls[0]).toEqual({
            model: "gemini-embedding-001",
            apiKey: "test-google-api-key",
        });

    });


    it("should export the initialized embeddings instance", () => {

        expect(embeddings).toBeDefined();

        expect(embeddings).toBeInstanceOf(Object);

    });

});