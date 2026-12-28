
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
    generateAiResponse: vi.fn(),
    classifyChatIntent: vi.fn(),

    loggerInfo: vi.fn(),
    loggerWarn: vi.fn(),
    loggerError: vi.fn(),
}));

vi.mock("../../src/services/ai.service.js", () => ({
    generateAiResponse: mocks.generateAiResponse,
}));

vi.mock("../../src/services/intent.service.js", () => ({
    classifyChatIntent: mocks.classifyChatIntent,
}));

vi.mock("../../src/utils/logger.js", () => ({
    logger: {
        info: mocks.loggerInfo,
        warn: mocks.loggerWarn,
        error: mocks.loggerError,
    },
}));

import { HumanMessage, SystemMessage } from "@langchain/core/messages";

import { runChatWorkflow } from "../../src/services/chat.graph.js";


describe("chat.graph", () => {

    beforeEach(() => {
        vi.clearAllMocks();

        mocks.generateAiResponse.mockReset();
        mocks.classifyChatIntent.mockReset();

        mocks.loggerInfo.mockReset();
        mocks.loggerWarn.mockReset();
        mocks.loggerError.mockReset();

        mocks.classifyChatIntent.mockResolvedValue({
            intent: "general",
            failed: false,
        });

        mocks.generateAiResponse.mockResolvedValue(
            "This is an AI response."
        );
    });


    // --------------------------------------------------
    // General workflow
    // --------------------------------------------------

    describe("runChatWorkflow", () => {

        it("should classify intent and generate a response", async () => {

            const messages = [
                new HumanMessage("What is Node.js?"),
            ];

            const result = await runChatWorkflow(
                messages,
                "request-1"
            );

            expect(result).toBe("This is an AI response.");

            expect(mocks.classifyChatIntent).toHaveBeenCalledWith(
                "What is Node.js?"
            );

            expect(mocks.generateAiResponse).toHaveBeenCalledTimes(1);

            const generatedMessages =
                mocks.generateAiResponse.mock.calls[0][0];

            expect(generatedMessages).toHaveLength(2);

            expect(generatedMessages[0]).toBe(messages[0]);

            expect(generatedMessages[1]).toBeInstanceOf(SystemMessage);

            expect(generatedMessages[1].content).toContain(
                "GENERAL RESPONSE INSTRUCTIONS"
            );

        });


        it("should reuse an already classified general intent", async () => {

            const messages = [
                new HumanMessage("Explain Express.js"),
            ];

            const result = await runChatWorkflow(
                messages,
                "request-2",
                "general"
            );

            expect(result).toBe("This is an AI response.");

            expect(mocks.classifyChatIntent).not.toHaveBeenCalled();

            const generatedMessages =
                mocks.generateAiResponse.mock.calls[0][0];

            expect(generatedMessages[1].content).toContain(
                "GENERAL RESPONSE INSTRUCTIONS"
            );

            expect(mocks.loggerInfo).toHaveBeenCalledWith(
                expect.objectContaining({
                    requestId: "request-2",
                    intent: "general",
                }),
                "Reusing previously classified user intent"
            );

        });


        it("should use the memory response instructions for memory intent", async () => {

            const messages = [
                new HumanMessage("What did I tell you earlier?"),
            ];

            const result = await runChatWorkflow(
                messages,
                "request-3",
                "memory"
            );

            expect(result).toBe("This is an AI response.");

            expect(mocks.classifyChatIntent).not.toHaveBeenCalled();

            const generatedMessages =
                mocks.generateAiResponse.mock.calls[0][0];

            expect(generatedMessages[1].content).toContain(
                "MEMORY RESPONSE INSTRUCTIONS"
            );

            expect(generatedMessages[1].content).toContain(
                "Do not invent personal facts"
            );

        });


        it("should use conversation response instructions for conversation intent", async () => {

            const messages = [
                new HumanMessage("What were we discussing?"),
            ];

            const result = await runChatWorkflow(
                messages,
                "request-4",
                "conversation"
            );

            expect(result).toBe("This is an AI response.");

            expect(mocks.classifyChatIntent).not.toHaveBeenCalled();

            const generatedMessages =
                mocks.generateAiResponse.mock.calls[0][0];

            expect(generatedMessages[1].content).toContain(
                "CONVERSATION RESPONSE INSTRUCTIONS"
            );

        });


        it("should classify intent using the latest human message", async () => {

            const messages = [
                new HumanMessage("First question"),
                new HumanMessage("Latest question"),
            ];

            await runChatWorkflow(
                messages,
                "request-5"
            );

            expect(mocks.classifyChatIntent).toHaveBeenCalledWith(
                "Latest question"
            );

        });


        it("should extract text from a multimodal human message", async () => {

            const messages = [
                new HumanMessage([
                    {
                        type: "text",
                        text: "Describe this image",
                    },
                    {
                        type: "image_url",
                        image_url: {
                            url: "data:image/png;base64,test",
                        },
                    },
                    {
                        type: "text",
                        text: " and explain its contents",
                    },
                ] as any),
            ];

            await runChatWorkflow(
                messages,
                "request-6"
            );

            expect(mocks.classifyChatIntent).toHaveBeenCalledWith(
                "Describe this image and explain its contents"
            );

        });


        it("should throw an error when no human message exists", async () => {

            const messages = [
                new SystemMessage("System instruction"),
            ];

            await expect(
                runChatWorkflow(
                    messages,
                    "request-7"
                )
            ).rejects.toThrow("User message not found");

            expect(mocks.classifyChatIntent).not.toHaveBeenCalled();

            expect(mocks.generateAiResponse).not.toHaveBeenCalled();

        });


        it("should use the fallback general intent when classification fails", async () => {

            mocks.classifyChatIntent.mockResolvedValue({
                intent: "general",
                failed: true,
            });

            const messages = [
                new HumanMessage("Explain APIs"),
            ];

            const result = await runChatWorkflow(
                messages,
                "request-8"
            );

            expect(result).toBe("This is an AI response.");

            expect(mocks.loggerWarn).toHaveBeenCalledWith(
                {
                    requestId: "request-8",
                },
                "Intent classification failed; using general intent"
            );

            const generatedMessages =
                mocks.generateAiResponse.mock.calls[0][0];

            expect(generatedMessages[1].content).toContain(
                "GENERAL RESPONSE INSTRUCTIONS"
            );

        });


        it("should preserve the original AI response without trimming it", async () => {

            mocks.generateAiResponse.mockResolvedValue(
                "  Response with surrounding spaces  "
            );

            const result = await runChatWorkflow(
                [new HumanMessage("Hello")],
                "request-9",
                "general"
            );

            expect(result).toBe(
                "  Response with surrounding spaces  "
            );

        });

    });


    // --------------------------------------------------
    // Response generation retry
    // --------------------------------------------------

    describe("response generation retry", () => {

        it("should retry when the first AI response is empty", async () => {

            mocks.generateAiResponse
                .mockResolvedValueOnce("")
                .mockResolvedValueOnce("Valid response");

            const result = await runChatWorkflow(
                [new HumanMessage("Explain TypeScript")],
                "request-10",
                "general"
            );

            expect(result).toBe("Valid response");

            expect(mocks.generateAiResponse).toHaveBeenCalledTimes(2);

            const firstAttemptMessages =
                mocks.generateAiResponse.mock.calls[0][0];

            const secondAttemptMessages =
                mocks.generateAiResponse.mock.calls[1][0];

            expect(firstAttemptMessages).toHaveLength(2);

            expect(secondAttemptMessages).toHaveLength(3);

            expect(
                secondAttemptMessages[2]
            ).toBeInstanceOf(HumanMessage);

            expect(secondAttemptMessages[2].content).toContain(
                "Your previous response was empty"
            );

        });


        it("should throw AppError after both generation attempts return empty responses", async () => {

            mocks.generateAiResponse
                .mockResolvedValueOnce("")
                .mockResolvedValueOnce("   ");

            await expect(
                runChatWorkflow(
                    [new HumanMessage("Explain databases")],
                    "request-11",
                    "general"
                )
            ).rejects.toThrow(
                "AI could not generate a valid response"
            );

            expect(mocks.generateAiResponse).toHaveBeenCalledTimes(2);

            expect(mocks.loggerError).toHaveBeenCalledWith(
                expect.objectContaining({
                    requestId: "request-11",
                    intent: "general",
                    attempts: 2,
                }),
                "LangGraph could not generate a valid response"
            );

        });


        it("should not retry when the first response is valid", async () => {

            mocks.generateAiResponse.mockResolvedValue(
                "Valid response"
            );

            const result = await runChatWorkflow(
                [new HumanMessage("Hello")],
                "request-12",
                "general"
            );

            expect(result).toBe("Valid response");

            expect(mocks.generateAiResponse).toHaveBeenCalledTimes(1);

        });


        it("should propagate AI generation errors", async () => {

            mocks.generateAiResponse.mockRejectedValue(
                new Error("Groq API unavailable")
            );

            await expect(
                runChatWorkflow(
                    [new HumanMessage("Hello")],
                    "request-13",
                    "general"
                )
            ).rejects.toThrow("Groq API unavailable");

            expect(mocks.generateAiResponse).toHaveBeenCalledTimes(1);

        });

    });

});
