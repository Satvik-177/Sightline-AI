import { describe, it, expect } from "vitest";
import { envSchema } from "../../src/config/env.js";

describe("Environment Schema Validation", () => {

    it("should accept valid environment variables", () => {
        const result = envSchema.safeParse({
            GROQ_API_KEY: "test-groq-key",
            GROQ_MODEL: "test-model",
            JWT_SECRET: "12345678901234567890123456789012",
            GOOGLE_API_KEY: "test-google-key",
            QDRANT_URL: "https://example.qdrant.io",
            QDRANT_API_KEY: "test-qdrant-key",
        });

        expect(result.success).toBe(true);
    });

    it("should reject an invalid JWT secret", () => {
        const result = envSchema.safeParse({
            GROQ_API_KEY: "test-groq-key",
            GROQ_MODEL: "test-model",
            JWT_SECRET: "short",
            GOOGLE_API_KEY: "test-google-key",
            QDRANT_URL: "https://example.qdrant.io",
            QDRANT_API_KEY: "test-qdrant-key",
        });

        expect(result.success).toBe(false);
    });

    it("should apply default environment values", () => {
        const result = envSchema.safeParse({
            GROQ_API_KEY: "test-groq-key",
            GROQ_MODEL: "test-model",
            JWT_SECRET: "12345678901234567890123456789012",
            GOOGLE_API_KEY: "test-google-key",
            QDRANT_URL: "https://example.qdrant.io",
            QDRANT_API_KEY: "test-qdrant-key",
        });

        expect(result.success).toBe(true);

        if (result.success) {
            expect(result.data.NODE_ENV).toBe("development");
            expect(result.data.PORT).toBe(5000);
            expect(result.data.CLIENT_ORIGIN).toBe("http://localhost:5173");
            expect(result.data.REDIS_URL).toBe("redis://127.0.0.1:6379");
        }
    });

});
