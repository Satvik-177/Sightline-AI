
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
    embedQueryMock,
    getCollectionMock,
    createPayloadIndexMock,
    upsertMock,
    queryMock,
    scrollMock,
    deleteMock,
} = vi.hoisted(() => ({
    embedQueryMock: vi.fn(),
    getCollectionMock: vi.fn(),
    createPayloadIndexMock: vi.fn(),
    upsertMock: vi.fn(),
    queryMock: vi.fn(),
    scrollMock: vi.fn(),
    deleteMock: vi.fn(),
}));

vi.mock("../../src/services/embedding.service.js", () => ({
    embeddings: {
        embedQuery: embedQueryMock,
    },
}));

vi.mock("../../src/services/qdrant.service.js", () => ({
    qdrantClient: {
        getCollection: getCollectionMock,
        createPayloadIndex: createPayloadIndexMock,
        upsert: upsertMock,
        query: queryMock,
        scroll: scrollMock,
        delete: deleteMock,
    },
    CONVERSATION_COLLECTION: "sightline_conversations",
}));

import {
    storeMessageEmbedding,
    retrieveRelevantMemories,
    getUserMemories,
    deleteUserMemory,
} from "../../src/services/memory.service.js";

describe("Memory Service", () => {
    const userId = "user-123";
    const conversationId = "conversation-123";
    const messageId = "message-123";

    const vector = [0.1, 0.2, 0.3];

    beforeEach(() => {
        vi.clearAllMocks();

        getCollectionMock.mockResolvedValue({
            payload_schema: {
                userId: {
                    data_type: "keyword",
                },
            },
        });

        createPayloadIndexMock.mockResolvedValue(undefined);

        embedQueryMock.mockResolvedValue(vector);

        upsertMock.mockResolvedValue({
            status: "completed",
        });

        queryMock.mockResolvedValue({
            points: [],
        });

        scrollMock.mockResolvedValue({
            points: [],
            next_page_offset: null,
        });

        deleteMock.mockResolvedValue({
            status: "completed",
        });
    });

    describe("storeMessageEmbedding", () => {
        it("should create missing payload indexes and store the message embedding", async () => {
            const createdAt = new Date("2026-12-20T10:00:00.000Z");

            const result = await storeMessageEmbedding({
                userId,
                conversationId,
                messageId,
                role: "user",
                content: "How do I reset my password?",
                createdAt,
            });

            expect(result).toEqual(expect.any(String));

            expect(getCollectionMock).toHaveBeenCalledWith(
                "sightline_conversations"
            );

            expect(createPayloadIndexMock).toHaveBeenCalledTimes(3);

            expect(createPayloadIndexMock).toHaveBeenCalledWith(
                "sightline_conversations",
                {
                    field_name: "conversationId",
                    field_schema: "keyword",
                    wait: true,
                }
            );

            expect(createPayloadIndexMock).toHaveBeenCalledWith(
                "sightline_conversations",
                {
                    field_name: "messageId",
                    field_schema: "keyword",
                    wait: true,
                }
            );

            expect(createPayloadIndexMock).toHaveBeenCalledWith(
                "sightline_conversations",
                {
                    field_name: "role",
                    field_schema: "keyword",
                    wait: true,
                }
            );

            expect(embedQueryMock).toHaveBeenCalledWith(
                "How do I reset my password?"
            );

            expect(upsertMock).toHaveBeenCalledWith(
                "sightline_conversations",
                {
                    wait: true,
                    points: [
                        {
                            id: result,
                            vector,
                            payload: {
                                userId,
                                conversationId,
                                messageId,
                                role: "user",
                                content: "How do I reset my password?",
                                createdAt: createdAt.toISOString(),
                            },
                        },
                    ],
                }
            );
        });

        it("should generate the same point ID for the same message ID", async () => {
            const message = {
                userId,
                conversationId,
                messageId,
                role: "user" as const,
                content: "Hello",
                createdAt: new Date("2026-12-20T10:00:00.000Z"),
            };

            const firstResult = await storeMessageEmbedding(message);
            const secondResult = await storeMessageEmbedding(message);

            expect(firstResult).toBe(secondResult);
        });

        it("should propagate an error when embedding generation fails", async () => {
            embedQueryMock.mockRejectedValue(
                new Error("Embedding service unavailable")
            );

            await expect(
                storeMessageEmbedding({
                    userId,
                    conversationId,
                    messageId,
                    role: "user",
                    content: "Hello",
                    createdAt: new Date(),
                })
            ).rejects.toThrow("Embedding service unavailable");

            expect(upsertMock).not.toHaveBeenCalled();
        });

        it("should propagate an error when Qdrant upsert fails", async () => {
            upsertMock.mockRejectedValue(
                new Error("Qdrant upsert failed")
            );

            await expect(
                storeMessageEmbedding({
                    userId,
                    conversationId,
                    messageId,
                    role: "assistant",
                    content: "Hello",
                    createdAt: new Date(),
                })
            ).rejects.toThrow("Qdrant upsert failed");

            expect(embedQueryMock).toHaveBeenCalled();
        });
    });

    describe("retrieveRelevantMemories", () => {
        it("should retrieve relevant memories using user and role filters", async () => {
            queryMock.mockResolvedValue({
                points: [
                    {
                        id: "point-1",
                        score: 0.91,
                        payload: {
                            messageId: "message-1",
                            conversationId: "conversation-1",
                            role: "user",
                            content: "I need help with my order",
                            createdAt: "2026-12-20T10:00:00.000Z",
                        },
                    },
                ],
            });

            const result = await retrieveRelevantMemories({
                userId,
                query: "Help with an order",
            });

            expect(embedQueryMock).toHaveBeenCalledWith(
                "Help with an order"
            );

            expect(queryMock).toHaveBeenCalledWith(
                "sightline_conversations",
                {
                    query: vector,
                    limit: 5,
                    score_threshold: 0.65,
                    filter: {
                        must: [
                            {
                                key: "userId",
                                match: { value: userId },
                            },
                            {
                                key: "role",
                                match: { value: "user" },
                            },
                        ],
                    },
                    with_payload: true,
                }
            );

            expect(result).toEqual([
                {
                    messageId: "message-1",
                    conversationId: "conversation-1",
                    role: "user",
                    content: "I need help with my order",
                    score: 0.91,
                    createdAt: "2026-12-20T10:00:00.000Z",
                },
            ]);
        });

        it("should apply the conversation filter when conversationId is provided", async () => {
            await retrieveRelevantMemories({
                userId,
                conversationId,
                query: "Previous question",
                limit: 3,
            });

            expect(queryMock).toHaveBeenCalledWith(
                "sightline_conversations",
                expect.objectContaining({
                    limit: 3,
                    filter: {
                        must: [
                            {
                                key: "userId",
                                match: { value: userId },
                            },
                            {
                                key: "role",
                                match: { value: "user" },
                            },
                            {
                                key: "conversationId",
                                match: { value: conversationId },
                            },
                        ],
                    },
                })
            );
        });

        it("should filter out memories with empty content", async () => {
            queryMock.mockResolvedValue({
                points: [
                    {
                        id: "point-1",
                        score: 0.9,
                        payload: {
                            messageId: "message-1",
                            conversationId,
                            content: "Valid memory",
                            createdAt: "2026-12-20T10:00:00.000Z",
                        },
                    },
                    {
                        id: "point-2",
                        score: 0.8,
                        payload: {
                            messageId: "message-2",
                            conversationId,
                            content: "",
                            createdAt: "2026-12-20T11:00:00.000Z",
                        },
                    },
                    {
                        id: "point-3",
                        score: 0.7,
                        payload: {
                            messageId: "message-3",
                            conversationId,
                            createdAt: "2026-12-20T12:00:00.000Z",
                        },
                    },
                ],
            });

            const result = await retrieveRelevantMemories({
                userId,
                query: "Test query",
            });

            expect(result).toHaveLength(1);
            expect(result[0].content).toBe("Valid memory");
        });

        it("should return an empty array when Qdrant has no matching memories", async () => {
            queryMock.mockResolvedValue({
                points: [],
            });

            const result = await retrieveRelevantMemories({
                userId,
                query: "Unknown topic",
            });

            expect(result).toEqual([]);
        });

        it("should propagate an error when memory search fails", async () => {
            queryMock.mockRejectedValue(
                new Error("Qdrant search failed")
            );

            await expect(
                retrieveRelevantMemories({
                    userId,
                    query: "Test query",
                })
            ).rejects.toThrow("Qdrant search failed");
        });
    });

    describe("getUserMemories", () => {
        it("should retrieve user memories and sort them newest first", async () => {
            scrollMock.mockResolvedValue({
                points: [
                    {
                        id: "point-1",
                        payload: {
                            messageId: "message-1",
                            conversationId: "conversation-1",
                            content: "Older memory",
                            createdAt: "2026-12-19T10:00:00.000Z",
                        },
                    },
                    {
                        id: "point-2",
                        payload: {
                            messageId: "message-2",
                            conversationId: "conversation-2",
                            content: "Newer memory",
                            createdAt: "2026-12-21T10:00:00.000Z",
                        },
                    },
                ],
                next_page_offset: "next-point",
            });

            const result = await getUserMemories({
                userId,
            });

            expect(scrollMock).toHaveBeenCalledWith(
                "sightline_conversations",
                {
                    limit: 50,
                    with_payload: true,
                    with_vector: false,
                    filter: {
                        must: [
                            {
                                key: "userId",
                                match: { value: userId },
                            },
                            {
                                key: "role",
                                match: { value: "user" },
                            },
                        ],
                    },
                }
            );

            expect(result.memories[0].content).toBe("Newer memory");
            expect(result.memories[1].content).toBe("Older memory");
            expect(result.nextCursor).toBe("next-point");
        });

        it("should apply the cursor when provided", async () => {
            await getUserMemories({
                userId,
                cursor: "cursor-123",
                limit: 10,
            });

            expect(scrollMock).toHaveBeenCalledWith(
                "sightline_conversations",
                expect.objectContaining({
                    limit: 10,
                    offset: "cursor-123",
                })
            );
        });

        it("should enforce the minimum and maximum limit boundaries", async () => {
            await getUserMemories({
                userId,
                limit: 0,
            });

            expect(scrollMock).toHaveBeenLastCalledWith(
                "sightline_conversations",
                expect.objectContaining({
                    limit: 1,
                })
            );

            await getUserMemories({
                userId,
                limit: 150,
            });

            expect(scrollMock).toHaveBeenLastCalledWith(
                "sightline_conversations",
                expect.objectContaining({
                    limit: 100,
                })
            );
        });

        it("should filter memories without a message ID or content", async () => {
            scrollMock.mockResolvedValue({
                points: [
                    {
                        id: "point-1",
                        payload: {
                            messageId: "message-1",
                            content: "Valid memory",
                            createdAt: "2026-12-20T10:00:00.000Z",
                        },
                    },
                    {
                        id: "point-2",
                        payload: {
                            messageId: "",
                            content: "Missing message ID",
                        },
                    },
                    {
                        id: "point-3",
                        payload: {
                            messageId: "message-3",
                            content: "",
                        },
                    },
                ],
                next_page_offset: null,
            });

            const result = await getUserMemories({
                userId,
            });

            expect(result.memories).toHaveLength(1);
            expect(result.memories[0].content).toBe("Valid memory");
            expect(result.nextCursor).toBeNull();
        });

        it("should propagate an error when scrolling memories fails", async () => {
            scrollMock.mockRejectedValue(
                new Error("Qdrant scroll failed")
            );

            await expect(
                getUserMemories({
                    userId,
                })
            ).rejects.toThrow("Qdrant scroll failed");
        });
    });

    describe("deleteUserMemory", () => {
        it("should delete only the specified user's user-role memory", async () => {
            await deleteUserMemory({
                userId,
                messageId,
            });

            expect(deleteMock).toHaveBeenCalledWith(
                "sightline_conversations",
                {
                    wait: true,
                    filter: {
                        must: [
                            {
                                key: "userId",
                                match: { value: userId },
                            },
                            {
                                key: "messageId",
                                match: { value: messageId },
                            },
                            {
                                key: "role",
                                match: { value: "user" },
                            },
                        ],
                    },
                }
            );
        });

        it("should propagate an error when memory deletion fails", async () => {
            deleteMock.mockRejectedValue(
                new Error("Qdrant delete failed")
            );

            await expect(
                deleteUserMemory({
                    userId,
                    messageId,
                })
            ).rejects.toThrow("Qdrant delete failed");
        });
    });
});
