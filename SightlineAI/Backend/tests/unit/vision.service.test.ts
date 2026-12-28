
import { beforeEach, describe, expect, it, vi } from "vitest";

const { invokeMock, constructorMock } = vi.hoisted(() => ({
    invokeMock: vi.fn(),
    constructorMock: vi.fn(),
}));

vi.mock("@langchain/groq", () => ({
    ChatGroq: class {
        constructor(config: unknown) {
            constructorMock(config);
        }

        invoke(messages: unknown[]) {
            return invokeMock(messages);
        }
    },
}));

vi.mock("../../src/config/env.js", () => ({
    env: {
        GROQ_API_KEY: "test-groq-api-key",
    },
}));

import { analyzeImage } from "../../src/services/vision.service.js";

describe("vision.service", () => {
    beforeEach(() => {
        invokeMock.mockReset();
    });

    describe("analyzeImage", () => {
        const imageDataUrl =
            "data:image/jpeg;base64,dGVzdC1pbWFnZS1kYXRh";

        const question = "Describe what is visible in this image.";

        it("should return a trimmed string response", async () => {
            invokeMock.mockResolvedValue({
                content: "  A person standing near a building.  ",
            });

            const result = await analyzeImage(imageDataUrl, question);

            expect(result).toBe(
                "A person standing near a building."
            );
        });

        it("should extract and join text blocks from an array response", async () => {
            invokeMock.mockResolvedValue({
                content: [
                    {
                        type: "text",
                        text: "A person is standing ",
                    },
                    {
                        type: "text",
                        text: "near a building.",
                    },
                ],
            });

            const result = await analyzeImage(imageDataUrl, question);

            expect(result).toBe(
                "A person is standing near a building."
            );
        });

        it("should ignore non-text content blocks", async () => {
            invokeMock.mockResolvedValue({
                content: [
                    {
                        type: "image",
                        image_url: "some-image-data",
                    },
                    {
                        type: "text",
                        text: "A red car is visible.",
                    },
                    {
                        type: "image",
                        image_url: "another-image-data",
                    },
                ],
            });

            const result = await analyzeImage(imageDataUrl, question);

            expect(result).toBe("A red car is visible.");
        });

        it("should return an empty string when the array contains no text blocks", async () => {
            invokeMock.mockResolvedValue({
                content: [
                    {
                        type: "image",
                        image_url: "some-image-data",
                    },
                ],
            });

            const result = await analyzeImage(imageDataUrl, question);

            expect(result).toBe("");
        });

        it("should return an empty string for unsupported response content", async () => {
            invokeMock.mockResolvedValue({
                content: null,
            });

            const result = await analyzeImage(imageDataUrl, question);

            expect(result).toBe("");
        });

        it("should send the question and image data URL to the vision model", async () => {
            invokeMock.mockResolvedValue({
                content: "Image analyzed.",
            });

            await analyzeImage(imageDataUrl, question);

            expect(invokeMock).toHaveBeenCalledTimes(1);

            const messages = invokeMock.mock.calls[0][0];

            expect(messages).toHaveLength(1);
            expect(messages[0].content).toEqual([
                {
                    type: "text",
                    text: question,
                },
                {
                    type: "image_url",
                    image_url: {
                        url: imageDataUrl,
                    },
                },
            ]);
        });
    });
});
