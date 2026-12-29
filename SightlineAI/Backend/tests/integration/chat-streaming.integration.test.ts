import {
    beforeAll,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from "vitest";

import request from "supertest";
import { Types } from "mongoose";

const mocks = vi.hoisted(() => ({
    generateAiResponse: vi.fn(),
    generateConversationSummary: vi.fn(),
    streamAiResponse: vi.fn(),
    addEmbeddingJob: vi.fn(),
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

describe("Chat Streaming and Editing Integration Tests", () => {
    let userAToken: string;
    let userBToken: string;

    let conversationAId: string;
    let userBConversationId: string;

    const uniqueId = `${Date.now()}-${Math.random()
        .toString(36)
        .slice(2, 8)}`;

    async function registerUser(email: string): Promise<string> {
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

    async function createConversation(token: string): Promise<string> {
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

    async function createMessage(
        conversationId: string,
        role: "user" | "assistant",
        content: string,
        createdAt: Date
    ) {
        return Message.create({
            conversationId,
            role,
            content,
            createdAt,
        });
    }

    function parseSSE(response: any): string {
        return response.text as string;
    }

    beforeAll(async () => {
        userAToken = await registerUser(
            `stream-user-a-${uniqueId}@example.com`
        );

        userBToken = await registerUser(
            `stream-user-b-${uniqueId}@example.com`
        );

        
    });

    beforeEach(async () => {
        vi.clearAllMocks();

        mocks.generateAiResponse.mockResolvedValue("general");

        mocks.generateConversationSummary.mockResolvedValue(
            "Integration test summary"
        );

        mocks.addEmbeddingJob.mockResolvedValue(undefined);

        mocks.streamAiResponse.mockImplementation(async () => {
            return (async function* () {
                yield { content: "Integration " };
                yield { content: "stream response." };
            })();
        });

        conversationAId = await createConversation(userAToken);
        userBConversationId = await createConversation(userBToken);
    });

    describe("Streaming Chat API", () => {
        it("should stream response chunks and persist messages", async () => {
            const content = "Explain streaming integration tests.";

            const response = await request(app)
                .post(
                    `/api/conversations/${conversationAId}/messages/stream`
                )
                .set("Authorization", `Bearer ${userAToken}`)
                .set("Accept", "text/event-stream")
                .send({ content });

            expect(response.status).toBe(200);

            expect(response.headers["content-type"]).toContain(
                "text/event-stream"
            );

            const responseText = parseSSE(response);

            expect(responseText).toContain("event: chunk");

            expect(responseText).toContain(
                '"content":"Integration "'
            );

            expect(responseText).toContain(
                '"content":"stream response."'
            );

            expect(responseText).toContain("event: done");

            const savedMessages = await Message.find({
                conversationId: conversationAId,
            }).sort({ createdAt: 1 });

            expect(savedMessages).toHaveLength(2);

            expect(savedMessages[0]?.role).toBe("user");
            expect(savedMessages[0]?.content).toBe(content);

            expect(savedMessages[1]?.role).toBe("assistant");
            expect(savedMessages[1]?.content).toBe(
                "Integration stream response."
            );

            expect(mocks.streamAiResponse).toHaveBeenCalledTimes(1);

            expect(mocks.addEmbeddingJob).toHaveBeenCalledTimes(2);
        });
    });

    describe("Regenerate Chat API", () => {
        it("should regenerate the latest assistant response", async () => {
            const userMessage = await createMessage(
                conversationAId,
                "user",
                "Explain Redis integration.",
                new Date("2026-01-01T10:00:00.000Z")
            );

            const assistantMessage = await createMessage(
                conversationAId,
                "assistant",
                "Old assistant response.",
                new Date("2026-01-01T10:01:00.000Z")
            );

            const response = await request(app)
                .post(
                    `/api/conversations/${conversationAId}/messages/${assistantMessage._id}/regenerate/stream`
                )
                .set("Authorization", `Bearer ${userAToken}`)
                .set("Accept", "text/event-stream")
                .send({});

            expect(response.status).toBe(200);

            const responseText = parseSSE(response);

            expect(responseText).toContain("event: chunk");
            expect(responseText).toContain("event: done");

            expect(responseText).toContain(
                '"content":"Integration "'
            );

            const updatedAssistantMessage = await Message.findById(
                assistantMessage._id
            );

            expect(updatedAssistantMessage).not.toBeNull();

            expect(updatedAssistantMessage?.role).toBe("assistant");

            expect(updatedAssistantMessage?.content).toBe(
                "Integration stream response."
            );

            const savedMessages = await Message.find({
                conversationId: conversationAId,
            });

            expect(savedMessages).toHaveLength(2);

            expect(
                savedMessages.some(
                    (message) =>
                        message._id.toString() ===
                        userMessage._id.toString()
                )
            ).toBe(true);

            expect(mocks.streamAiResponse).toHaveBeenCalledTimes(1);

            expect(mocks.addEmbeddingJob).toHaveBeenCalled();
        });

        it("should not regenerate another user's conversation", async () => {
            const userMessage = await createMessage(
                userBConversationId,
                "user",
                "Another user's question.",
                new Date("2026-01-01T10:00:00.000Z")
            );

            const assistantMessage = await createMessage(
                userBConversationId,
                "assistant",
                "Another user's response.",
                new Date("2026-01-01T10:01:00.000Z")
            );

            const response = await request(app)
                .post(
                    `/api/conversations/${userBConversationId}/messages/${assistantMessage._id}/regenerate/stream`
                )
                .set("Authorization", `Bearer ${userAToken}`)
                .set("Accept", "text/event-stream")
                .send({});

            // The controller has already started the SSE response.
            // Service errors are therefore returned as SSE error events.
            expect(response.status).toBe(200);

            expect(parseSSE(response)).toContain("event: error");

            const unchangedMessage = await Message.findById(
                assistantMessage._id
            );

            expect(unchangedMessage?.content).toBe(
                "Another user's response."
            );

            expect(
                await Message.countDocuments({
                    conversationId: userBConversationId,
                })
            ).toBe(2);

            expect(mocks.streamAiResponse).not.toHaveBeenCalled();

            expect(userMessage).toBeDefined();
        });
    });

    describe("Message Editing API", () => {
        it("should delete the selected message and all subsequent messages", async () => {
            const firstUserMessage = await createMessage(
                conversationAId,
                "user",
                "First question.",
                new Date("2026-01-01T10:00:00.000Z")
            );

            const targetUserMessage = await createMessage(
                conversationAId,
                "user",
                "Question to edit.",
                new Date("2026-01-01T10:01:00.000Z")
            );

            await createMessage(
                conversationAId,
                "assistant",
                "Old assistant response.",
                new Date("2026-01-01T10:02:00.000Z")
            );

            await createMessage(
                conversationAId,
                "user",
                "Later question.",
                new Date("2026-01-01T10:03:00.000Z")
            );

            const response = await request(app)
                .delete(
                    `/api/conversations/${conversationAId}/messages/${targetUserMessage._id}`
                )
                .set("Authorization", `Bearer ${userAToken}`);

            expect(response.status).toBe(200);

            expect(response.body.success).toBe(true);

            const remainingMessages = await Message.find({
                conversationId: conversationAId,
            });

            expect(remainingMessages).toHaveLength(1);

            expect(remainingMessages[0]?._id.toString()).toBe(
                firstUserMessage._id.toString()
            );

            expect(remainingMessages[0]?.content).toBe(
                "First question."
            );
        });

        it("should reject editing another user's message", async () => {
            const targetMessage = await createMessage(
                userBConversationId,
                "user",
                "Another user's message.",
                new Date("2026-01-01T10:00:00.000Z")
            );

            const response = await request(app)
                .delete(
                    `/api/conversations/${userBConversationId}/messages/${targetMessage._id}`
                )
                .set("Authorization", `Bearer ${userAToken}`);

            expect(response.status).toBe(404);

            const unchangedMessage = await Message.findById(
                targetMessage._id
            );

            expect(unchangedMessage).not.toBeNull();

            expect(unchangedMessage?.content).toBe(
                "Another user's message."
            );

            expect(
                await Message.countDocuments({
                    conversationId: userBConversationId,
                })
            ).toBe(1);
        });

        it("should reject an invalid message ID", async () => {
            const response = await request(app)
                .delete(
                    `/api/conversations/${conversationAId}/messages/invalid-message-id`
                )
                .set("Authorization", `Bearer ${userAToken}`);

            expect(response.status).toBe(400);

            expect(
                await Message.countDocuments({
                    conversationId: conversationAId,
                })
            ).toBe(0);
        });
    });
});