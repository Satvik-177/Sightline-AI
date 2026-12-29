
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

// Mock only the external embedding provider.
// Qdrant operations remain real.
vi.mock("../../src/services/embedding.service.js", () => ({
    embeddings: {
        embedQuery: vi.fn(async (_text: string) => [
            1, 0, 0, 0, 0, 0, 0, 0,
        ]),
    },
}));

import { qdrantClient, CONVERSATION_COLLECTION } from "../../src/services/qdrant.service.js";

import {
    storeMessageEmbedding,
    retrieveRelevantMemories,
    getUserMemories,
    deleteUserMemory,
} from "../../src/services/memory.service.js";

const uniqueId = `${Date.now()}-${Math.random().toString(36).slice(2)}`;

function createMessage(
    overrides: Partial<{
        userId: string;
        conversationId: string;
        messageId: string;
        role: "user" | "assistant";
        content: string;
        createdAt: Date;
    }> = {}
) {
    return {
        userId: `user-${uniqueId}`,
        conversationId: `conversation-${uniqueId}`,
        messageId: `message-${uniqueId}-${Math.random().toString(36).slice(2)}`,
        role: "user" as const,
        content: "Remember my Sightline AI project architecture",
        createdAt: new Date(),
        ...overrides,
    };
}

describe("Memory Service Integration Tests", () => {
    beforeAll(async () => {
        // Ensure a clean collection in the isolated test Qdrant instance.
        const { exists } = await qdrantClient.collectionExists(
            CONVERSATION_COLLECTION
        );

        if (exists) {
            await qdrantClient.deleteCollection(CONVERSATION_COLLECTION);
        }

        await qdrantClient.createCollection(
            CONVERSATION_COLLECTION,
            {
                vectors: {
                    size: 8,
                    distance: "Cosine",
                },
            }
        );
    });

    afterAll(async () => {
        // Remove the integration-test collection.
        const { exists } = await qdrantClient.collectionExists(
            CONVERSATION_COLLECTION
        );

        if (exists) {
            await qdrantClient.deleteCollection(CONVERSATION_COLLECTION);
        }
    });

    describe("Store Message Embedding", () => {
        it("should store a message embedding in Qdrant", async () => {
            const message = createMessage();

            const pointId = await storeMessageEmbedding(message);

            expect(pointId).toBeTruthy();

            const result = await retrieveRelevantMemories({
                userId: message.userId,
                query: message.content,
            });

            expect(result).toHaveLength(1);
            expect(result[0].messageId).toBe(message.messageId);
            expect(result[0].content).toBe(message.content);
        });

        it("should generate a deterministic point ID for the same message", async () => {
            const message = createMessage();

            const firstPointId = await storeMessageEmbedding(message);
            const secondPointId = await storeMessageEmbedding(message);

            expect(secondPointId).toBe(firstPointId);

            const result = await getUserMemories({
                userId: message.userId,
            });

            expect(
                result.memories.filter(
                    (memory) => memory.messageId === message.messageId
                )
            ).toHaveLength(1);
        });
    });

    describe("Retrieve Relevant Memories", () => {
        it("should retrieve memories belonging to the requested user", async () => {
            const userAMessage = createMessage({
                userId: `user-a-${uniqueId}`,
            });

            const userBMessage = createMessage({
                userId: `user-b-${uniqueId}`,
            });

            await storeMessageEmbedding(userAMessage);
            await storeMessageEmbedding(userBMessage);

            const result = await retrieveRelevantMemories({
                userId: userAMessage.userId,
                query: userAMessage.content,
            });

            expect(result).toHaveLength(1);
            expect(result[0].messageId).toBe(userAMessage.messageId);
        });

        it("should filter memories by conversation ID when provided", async () => {
            const firstMessage = createMessage({
                userId: `conversation-filter-${uniqueId}`,
                conversationId: `conversation-one-${uniqueId}`,
            });

            const secondMessage = createMessage({
                userId: firstMessage.userId,
                conversationId: `conversation-two-${uniqueId}`,
            });

            await storeMessageEmbedding(firstMessage);
            await storeMessageEmbedding(secondMessage);

            const result = await retrieveRelevantMemories({
                userId: firstMessage.userId,
                conversationId: firstMessage.conversationId,
                query: firstMessage.content,
            });

            expect(result).toHaveLength(1);
            expect(result[0].messageId).toBe(firstMessage.messageId);
            expect(result[0].conversationId).toBe(
                firstMessage.conversationId
            );
        });

        it("should exclude assistant messages from memory retrieval", async () => {
            const userMessage = createMessage({
                userId: `role-filter-${uniqueId}`,
                role: "user",
            });

            const assistantMessage = createMessage({
                userId: userMessage.userId,
                role: "assistant",
            });

            await storeMessageEmbedding(userMessage);
            await storeMessageEmbedding(assistantMessage);

            const result = await retrieveRelevantMemories({
                userId: userMessage.userId,
                query: userMessage.content,
            });

            expect(result).toHaveLength(1);
            expect(result[0].messageId).toBe(userMessage.messageId);
            expect(result[0].role).toBe("user");
        });
    });

    describe("Get User Memories", () => {
        it("should return user memories sorted by newest creation date", async () => {
            const userId = `sorting-user-${uniqueId}`;

            const olderMessage = createMessage({
                userId,
                messageId: `older-${uniqueId}`,
                createdAt: new Date("2026-01-01T10:00:00.000Z"),
                content: "Older memory",
            });

            const newerMessage = createMessage({
                userId,
                messageId: `newer-${uniqueId}`,
                createdAt: new Date("2026-01-02T10:00:00.000Z"),
                content: "Newer memory",
            });

            await storeMessageEmbedding(olderMessage);
            await storeMessageEmbedding(newerMessage);

            const result = await getUserMemories({ userId });

            expect(result.memories).toHaveLength(2);
            expect(result.memories[0].messageId).toBe(
                newerMessage.messageId
            );
            expect(result.memories[1].messageId).toBe(
                olderMessage.messageId
            );
        });

        it("should respect the requested page limit and return a next cursor", async () => {
            const userId = `pagination-user-${uniqueId}`;

            await storeMessageEmbedding(
                createMessage({
                    userId,
                    messageId: `pagination-one-${uniqueId}`,
                })
            );

            await storeMessageEmbedding(
                createMessage({
                    userId,
                    messageId: `pagination-two-${uniqueId}`,
                })
            );

            const result = await getUserMemories({
                userId,
                limit: 1,
            });

            expect(result.memories).toHaveLength(1);
            expect(result.nextCursor).toBeTruthy();
        });
    });

    describe("Delete User Memory", () => {
        it("should delete a specific user's memory from Qdrant", async () => {
            const message = createMessage({
                userId: `delete-user-${uniqueId}`,
            });

            await storeMessageEmbedding(message);

            await deleteUserMemory({
                userId: message.userId,
                messageId: message.messageId,
            });

            const result = await retrieveRelevantMemories({
                userId: message.userId,
                query: message.content,
            });

            expect(result).toHaveLength(0);
        });
    });
});
