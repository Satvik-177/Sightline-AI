
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import { Types } from "mongoose";

const mocks = vi.hoisted(() => ({
    runChatWorkflow: vi.fn(),
    generateAiResponse: vi.fn(),
    generateConversationSummary: vi.fn(),
    streamAiResponse: vi.fn(),
    addEmbeddingJob: vi.fn(),
}));

vi.mock("../../src/services/chat.graph.js", () => ({
    runChatWorkflow: mocks.runChatWorkflow,
}));

vi.mock("../../src/services/ai.service.js", () => ({
    generateAiResponse: mocks.generateAiResponse,
    generateConversationSummary: mocks.generateConversationSummary,
    streamAiResponse: mocks.streamAiResponse,
}));

vi.mock("../../src/queues/embedding.queue.js", () => ({
    addEmbeddingJob: mocks.addEmbeddingJob,
    embeddingQueue: {},
}));

import app from "../../src/app.js";
import { Message } from "../../src/Models/Message.js";

describe("Chat API Integration Tests", () => {
    let userAToken: string;
    let userBToken: string;

    let conversationAId: string;

    let userBConversationId: string;

    const uniqueId = `${Date.now()}-${Math.random()
        .toString(36)
        .slice(2, 8)}`;

    async function registerUser(email: string) {
        const response = await request(app)
            .post("/api/auth/signup")
            .send({
                name: "Integration User",
                email,
                password: "IntegrationPassword123!",
            });

        expect(response.status).toBe(201);

        const token =
            response.body.data?.token ??
            response.body.token;

        expect(token).toBeTruthy();

        return token as string;
    }

    async function createConversation(token: string) {
        const response = await request(app)
            .post("/api/conversations")
            .set("Authorization", `Bearer ${token}`)
            .send({});

        expect(response.status).toBe(201);

        const conversationId =
            response.body.data?._id ??
            response.body._id;

        expect(conversationId).toBeTruthy();

        return conversationId as string;
    }

    beforeAll(async () => {
        userAToken = await registerUser(
            `chat-user-a-${uniqueId}@example.com`
        );

        userBToken = await registerUser(
            `chat-user-b-${uniqueId}@example.com`
        );

        userBConversationId = await createConversation(userBToken);
    });

    beforeEach(async () => {
        vi.clearAllMocks();

        mocks.runChatWorkflow.mockResolvedValue(
            "This is an integration test AI response."
        );

        mocks.generateAiResponse.mockResolvedValue(
            "Integration Test Conversation"
        );

        mocks.generateConversationSummary.mockResolvedValue(
            "Integration test summary"
        );

        mocks.addEmbeddingJob.mockResolvedValue(undefined);

        mocks.streamAiResponse.mockImplementation(async function* () {
            yield { content: "Integration " };
            yield { content: "stream response." };
        });

        conversationAId = await createConversation(userAToken);
    });

    describe("Normal Chat Message", () => {
        it("should send a message and persist user and assistant messages", async () => {
            const content = "Explain integration testing.";

            const response = await request(app)
                .post(`/api/conversations/${conversationAId}/messages`)
                .set("Authorization", `Bearer ${userAToken}`)
                .send({ content });

            expect(response.status).toBe(200);

            expect(response.body.userMessage).toBeDefined();
            expect(response.body.assistantMessage).toBeDefined();

            expect(response.body.userMessage.content).toBe(content);
            expect(response.body.userMessage.role).toBe("user");

            expect(response.body.assistantMessage.content).toBe(
                "This is an integration test AI response."
            );

            expect(response.body.assistantMessage.role).toBe("assistant");

            const savedMessages = await Message.find({
                conversationId: conversationAId,
            }).sort({ createdAt: 1 });

            expect(savedMessages).toHaveLength(2);

            expect(savedMessages[0]?.content).toBe(content);
            expect(savedMessages[0]?.role).toBe("user");

            expect(savedMessages[1]?.content).toBe(
                "This is an integration test AI response."
            );
            expect(savedMessages[1]?.role).toBe("assistant");

            expect(mocks.runChatWorkflow).toHaveBeenCalledTimes(1);

            expect(mocks.addEmbeddingJob).toHaveBeenCalledTimes(2);
        });
    });

    describe("Message Validation", () => {
        it("should reject an empty message", async () => {
            const response = await request(app)
                .post(`/api/conversations/${conversationAId}/messages`)
                .set("Authorization", `Bearer ${userAToken}`)
                .send({ content: "   " });

            expect(response.status).toBe(400);

            expect(
                await Message.countDocuments({
                    conversationId: conversationAId,
                })
            ).toBe(0);

            expect(mocks.runChatWorkflow).not.toHaveBeenCalled();
        });

        it("should reject a request with missing content", async () => {
            const response = await request(app)
                .post(`/api/conversations/${conversationAId}/messages`)
                .set("Authorization", `Bearer ${userAToken}`)
                .send({});

            expect(response.status).toBe(400);

            expect(
                await Message.countDocuments({
                    conversationId: conversationAId,
                })
            ).toBe(0);

            expect(mocks.runChatWorkflow).not.toHaveBeenCalled();
        });

        it("should reject a message exceeding 10000 characters", async () => {
            const response = await request(app)
                .post(`/api/conversations/${conversationAId}/messages`)
                .set("Authorization", `Bearer ${userAToken}`)
                .send({
                    content: "a".repeat(10001),
                });

            expect(response.status).toBe(400);

            expect(
                await Message.countDocuments({
                    conversationId: conversationAId,
                })
            ).toBe(0);

            expect(mocks.runChatWorkflow).not.toHaveBeenCalled();
        });
    });

    describe("Authentication and Authorization", () => {
        it("should reject a request without an authentication token", async () => {
            const response = await request(app)
                .post(`/api/conversations/${conversationAId}/messages`)
                .send({
                    content: "This request has no token.",
                });

            expect(response.status).toBe(401);

            expect(mocks.runChatWorkflow).not.toHaveBeenCalled();
        });

        it("should reject a message sent to a non-existent conversation", async () => {
            const invalidConversationId = new Types.ObjectId().toString();

            const response = await request(app)
                .post(
                    `/api/conversations/${invalidConversationId}/messages`
                )
                .set("Authorization", `Bearer ${userAToken}`)
                .send({
                    content: "This conversation does not exist.",
                });

            expect(response.status).toBe(404);

            expect(mocks.runChatWorkflow).not.toHaveBeenCalled();
        });

        it("should reject sending a message to another user's conversation", async () => {
            const response = await request(app)
                .post(
                    `/api/conversations/${userBConversationId}/messages`
                )
                .set("Authorization", `Bearer ${userAToken}`)
                .send({
                    content: "Trying to access another user's conversation.",
                });

            expect(response.status).toBe(404);

            expect(mocks.runChatWorkflow).not.toHaveBeenCalled();

            expect(
                await Message.countDocuments({
                    conversationId: userBConversationId,
                })
            ).toBe(0);
        });
    });

    describe("AI Workflow Failure", () => {
        it("should return 503 when the AI workflow fails", async () => {
            mocks.runChatWorkflow.mockRejectedValueOnce(
                new Error("Simulated AI workflow failure")
            );

            const content = "Test AI service failure.";

            const response = await request(app)
                .post(`/api/conversations/${conversationAId}/messages`)
                .set("Authorization", `Bearer ${userAToken}`)
                .send({ content });

            expect(response.status).toBe(503);

            const savedMessages = await Message.find({
                conversationId: conversationAId,
            });

            // The user message is saved before AI generation starts.
            expect(savedMessages).toHaveLength(1);
            expect(savedMessages[0]?.role).toBe("user");
            expect(savedMessages[0]?.content).toBe(content);

            expect(mocks.runChatWorkflow).toHaveBeenCalledTimes(1);

            expect(mocks.addEmbeddingJob).not.toHaveBeenCalled();
        });
    });
});
