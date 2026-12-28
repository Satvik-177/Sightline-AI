
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
    generateAiResponse: vi.fn(),
}));

vi.mock("../../src/services/ai.service.js", () => ({
    generateAiResponse: mocks.generateAiResponse,
}));

import { HumanMessage, SystemMessage } from "@langchain/core/messages";
import { classifyChatIntent } from "../../src/services/intent.service.js";


describe("intent.service", () => {

    beforeEach(() => {
        vi.clearAllMocks();
        mocks.generateAiResponse.mockReset();
    });


    describe("classifyChatIntent", () => {

        it("should classify a general query", async () => {

            mocks.generateAiResponse.mockResolvedValue("general");

            const result = await classifyChatIntent(
                "Explain Node.js"
            );

            expect(result).toEqual({
                intent: "general",
                failed: false,
            });

        });


        it("should classify a memory-related query", async () => {

            mocks.generateAiResponse.mockResolvedValue("memory");

            const result = await classifyChatIntent(
                "What are my career goals?"
            );

            expect(result).toEqual({
                intent: "memory",
                failed: false,
            });

        });


        it("should classify a conversation-related query", async () => {

            mocks.generateAiResponse.mockResolvedValue("conversation");

            const result = await classifyChatIntent(
                "Summarize our current discussion"
            );

            expect(result).toEqual({
                intent: "conversation",
                failed: false,
            });

        });


        it("should normalize uppercase classification output", async () => {

            mocks.generateAiResponse.mockResolvedValue("MEMORY");

            const result = await classifyChatIntent(
                "What did I tell you earlier?"
            );

            expect(result).toEqual({
                intent: "memory",
                failed: false,
            });

        });


        it("should trim whitespace and remove punctuation from classification output", async () => {

            mocks.generateAiResponse.mockResolvedValue(
                "  Conversation!  "
            );

            const result = await classifyChatIntent(
                "Continue our previous discussion"
            );

            expect(result).toEqual({
                intent: "conversation",
                failed: false,
            });

        });


        it("should return general intent for an invalid classification", async () => {

            mocks.generateAiResponse.mockResolvedValue(
                "technical"
            );

            const result = await classifyChatIntent(
                "Explain REST APIs"
            );

            expect(result).toEqual({
                intent: "general",
                failed: false,
            });

        });


        it("should return general intent for an empty classification", async () => {

            mocks.generateAiResponse.mockResolvedValue("");

            const result = await classifyChatIntent(
                "Hello"
            );

            expect(result).toEqual({
                intent: "general",
                failed: false,
            });

        });


        it("should return general intent with failed true when AI generation throws an error", async () => {

            mocks.generateAiResponse.mockRejectedValue(
                new Error("AI service unavailable")
            );

            const result = await classifyChatIntent(
                "What are my preferences?"
            );

            expect(result).toEqual({
                intent: "general",
                failed: true,
            });

        });


        it("should pass system and user messages to AI generation", async () => {

            mocks.generateAiResponse.mockResolvedValue("general");

            const userQuery = "Explain TypeScript";

            await classifyChatIntent(userQuery);

            expect(mocks.generateAiResponse).toHaveBeenCalledTimes(1);

            const messages = mocks.generateAiResponse.mock.calls[0][0];

            expect(messages).toHaveLength(2);

            expect(messages[0]).toBeInstanceOf(SystemMessage);

            expect(messages[0].content).toContain(
                "You are an intent classification system."
            );

            expect(messages[0].content).toContain(
                "Allowed outputs: general, memory, conversation."
            );

            expect(messages[1]).toBeInstanceOf(HumanMessage);

            expect(messages[1].content).toBe(userQuery);

        });

    });

});
