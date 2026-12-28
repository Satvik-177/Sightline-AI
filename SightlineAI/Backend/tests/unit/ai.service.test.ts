import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
    constructorConfig: undefined as any,
    invoke: vi.fn(),
    bindTools: vi.fn(),
    invokeWithTools: vi.fn(),
    stream: vi.fn(),
}));

// FIX: The path must be relative to this test file (tests/unit/),
// so it needs "../../src", the same as the import further below.
vi.mock("../../src/config/env.js", () => ({
    env: {
        GROQ_MODEL: "test-groq-model",
        GROQ_API_KEY: "test-groq-api-key",
    },
}));

vi.mock("@langchain/groq", () => ({
    ChatGroq: class {
        constructor(config: any) {
            mocks.constructorConfig = config;
        }

        invoke = mocks.invoke;

        bindTools = mocks.bindTools;

        stream = mocks.stream;
    },
}));

vi.mock("@langchain/core/messages", () => ({
    HumanMessage: class {
        content: string;

        constructor(content: string) {
            this.content = content;
        }
    },

    SystemMessage: class {
        content: string;

        constructor(content: string) {
            this.content = content;
        }
    },
}));

import {
    generateAiResponse,
    generateAiResponseWithTools,
    streamAiResponse,
    generateConversationSummary,
} from "../../src/services/ai.service.js";


describe("ai.service", () => {

    beforeEach(() => {
        vi.clearAllMocks();

        mocks.invoke.mockReset();
        mocks.bindTools.mockReset();
        mocks.invokeWithTools.mockReset();
        mocks.stream.mockReset();

        mocks.bindTools.mockReturnValue({
            invoke: mocks.invokeWithTools,
        });
    });


    // --------------------------------------------------
    // ChatGroq initialization
    // --------------------------------------------------

    describe("model initialization", () => {

        it("should initialize ChatGroq with the configured model options", async () => {

            expect(mocks.constructorConfig).toEqual({
                model: "test-groq-model",
                apiKey: "test-groq-api-key",
                temperature: 0.7,
                maxTokens: 1024,
            });

        });

    });


    // --------------------------------------------------
    // generateAiResponse
    // --------------------------------------------------

    describe("generateAiResponse", () => {

        it("should return response content when content is a string", async () => {

            mocks.invoke.mockResolvedValue({
                content: "Hello from AI",
            });

            const messages: any[] = [
                { content: "Hello" },
            ];

            const result = await generateAiResponse(messages);

            expect(result).toBe("Hello from AI");

            expect(mocks.invoke).toHaveBeenCalledWith(messages);

            expect(mocks.invoke).toHaveBeenCalledTimes(1);

        });


        it("should extract and join text blocks from array content", async () => {

            mocks.invoke.mockResolvedValue({
                content: [
                    {
                        type: "text",
                        text: "Hello ",
                    },
                    {
                        type: "image",
                        image_url: "image-data",
                    },
                    {
                        type: "text",
                        text: "from AI",
                    },
                ],
            });

            const result = await generateAiResponse([]);

            expect(result).toBe("Hello from AI");

        });


        it("should return an empty string when content is not a string or array", async () => {

            mocks.invoke.mockResolvedValue({
                content: null,
            });

            const result = await generateAiResponse([]);

            expect(result).toBe("");

        });


        it("should propagate model invocation errors", async () => {

            mocks.invoke.mockRejectedValue(
                new Error("Groq API failed")
            );

            await expect(
                generateAiResponse([])
            ).rejects.toThrow("Groq API failed");

        });

    });


    // --------------------------------------------------
    // generateAiResponseWithTools
    // --------------------------------------------------

    describe("generateAiResponseWithTools", () => {

        it("should bind MCP tools to the model and invoke it", async () => {

            const messages: any[] = [
                { content: "Find information" },
            ];

            const tools: any = [
                {
                    name: "search",
                    description: "Search information",
                },
            ];

            const expectedResponse = {
                content: "Tool response",
                tool_calls: [],
            };

            mocks.invokeWithTools.mockResolvedValue(expectedResponse);

            const result = await generateAiResponseWithTools(
                messages,
                tools
            );

            expect(mocks.bindTools).toHaveBeenCalledWith(tools);

            expect(mocks.bindTools).toHaveBeenCalledTimes(1);

            expect(mocks.invokeWithTools).toHaveBeenCalledWith(messages);

            expect(result).toBe(expectedResponse);

        });


        it("should propagate errors from tool-enabled model invocation", async () => {

            const tools: any = [];

            mocks.invokeWithTools.mockRejectedValue(
                new Error("Tool invocation failed")
            );

            await expect(
                generateAiResponseWithTools([], tools)
            ).rejects.toThrow("Tool invocation failed");

            expect(mocks.bindTools).toHaveBeenCalledWith(tools);

        });

    });


    // --------------------------------------------------
    // streamAiResponse
    // --------------------------------------------------

    describe("streamAiResponse", () => {

        it("should stream model responses without an abort signal", async () => {

            const messages: any[] = [
                { content: "Generate response" },
            ];

            const expectedStream = {
                async *[Symbol.asyncIterator]() {
                    yield {
                        content: "Hello",
                    };
                },
            };

            mocks.stream.mockResolvedValue(expectedStream);

            const result = await streamAiResponse(messages);

            expect(mocks.stream).toHaveBeenCalledWith(
                messages,
                undefined
            );

            expect(result).toBe(expectedStream);

        });


        it("should pass the abort signal to the model stream", async () => {

            const messages: any[] = [
                { content: "Generate response" },
            ];

            const controller = new AbortController();

            const expectedStream = {
                async *[Symbol.asyncIterator]() {
                    yield {
                        content: "Hello",
                    };
                },
            };

            mocks.stream.mockResolvedValue(expectedStream);

            const result = await streamAiResponse(
                messages,
                controller.signal
            );

            expect(mocks.stream).toHaveBeenCalledWith(
                messages,
                {
                    signal: controller.signal,
                }
            );

            expect(result).toBe(expectedStream);

        });


        it("should propagate streaming errors", async () => {

            mocks.stream.mockRejectedValue(
                new Error("Streaming failed")
            );

            await expect(
                streamAiResponse([])
            ).rejects.toThrow("Streaming failed");

        });

    });


    // --------------------------------------------------
    // generateConversationSummary
    // --------------------------------------------------

    describe("generateConversationSummary", () => {

        it("should generate a summary using the existing summary and new messages", async () => {

            mocks.invoke.mockResolvedValue({
                content: " Updated conversation summary ",
            });

            const messages = [
                {
                    role: "user" as const,
                    content: "I am building Sightline AI.",
                },
                {
                    role: "assistant" as const,
                    content: "We can use Node.js and TypeScript.",
                },
            ];

            const result = await generateConversationSummary(
                "User is learning backend development.",
                messages
            );

            expect(result).toBe("Updated conversation summary");

            expect(mocks.invoke).toHaveBeenCalledTimes(1);

            const invokedMessages = mocks.invoke.mock.calls[0][0];

            expect(invokedMessages).toHaveLength(2);

            expect(invokedMessages[0].content).toContain(
                "conversation summarization assistant"
            );

            expect(invokedMessages[1].content).toContain(
                "User is learning backend development."
            );

            expect(invokedMessages[1].content).toContain(
                "User: I am building Sightline AI."
            );

            expect(invokedMessages[1].content).toContain(
                "Assistant: We can use Node.js and TypeScript."
            );

        });


        it("should use the fallback text when no previous summary exists", async () => {

            mocks.invoke.mockResolvedValue({
                content: "New conversation summary",
            });

            const result = await generateConversationSummary(
                "",
                [
                    {
                        role: "user",
                        content: "Hello",
                    },
                ]
            );

            expect(result).toBe("New conversation summary");

            const invokedMessages = mocks.invoke.mock.calls[0][0];

            expect(invokedMessages[1].content).toContain(
                "No previous summary exists."
            );

        });


        it("should throw an error when AI returns an empty summary", async () => {

            mocks.invoke.mockResolvedValue({
                content: "   ",
            });

            await expect(
                generateConversationSummary(
                    "",
                    [
                        {
                            role: "user",
                            content: "Hello",
                        },
                    ]
                )
            ).rejects.toThrow(
                "AI generated an empty conversation summary."
            );

        });


        it("should propagate model invocation errors", async () => {

            mocks.invoke.mockRejectedValue(
                new Error("Summary generation failed")
            );

            await expect(
                generateConversationSummary(
                    "",
                    [
                        {
                            role: "user",
                            content: "Hello",
                        },
                    ]
                )
            ).rejects.toThrow("Summary generation failed");

        });

    });

});