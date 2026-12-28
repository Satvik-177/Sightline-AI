import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
    embedQuery: vi.fn<() => Promise<number[]>>(),
    collectionExists: vi.fn<
        () => Promise<{ exists: boolean }>
    >(),
    createCollection: vi.fn<
        (
            collectionName: string,
            config: {
                vectors: {
                    size: number;
                    distance: "Cosine";
                };
            }
        ) => Promise<void>
    >(),
    getCollection: vi.fn<
        () => Promise<{
            config: {
                params: {
                    vectors: unknown;
                };
            };
        }>
    >(),
}));

vi.mock("@qdrant/js-client-rest", () => ({
    QdrantClient: class {
        collectionExists = mocks.collectionExists;
        createCollection = mocks.createCollection;
        getCollection = mocks.getCollection;

        constructor(_config: unknown) {}
    },
}));

vi.mock("../../src/config/env.js", () => ({
    env: {
        QDRANT_URL: "http://localhost:6333",
        QDRANT_API_KEY: "test-api-key",
    },
}));

vi.mock("../../src/services/embedding.service.js", () => ({
    embeddings: {
        embedQuery: mocks.embedQuery,
    },
}));

import {
    qdrantClient,
    CONVERSATION_COLLECTION,
    initializeQdrant,
} from "../../src/services/qdrant.service.js";


describe("qdrant.service", () => {

    beforeEach(() => {
        vi.clearAllMocks();

        mocks.embedQuery.mockResolvedValue([0.1, 0.2, 0.3]);

        mocks.collectionExists.mockResolvedValue({
            exists: true,
        });

        mocks.createCollection.mockResolvedValue(undefined);

        mocks.getCollection.mockResolvedValue({
            config: {
                params: {
                    vectors: {
                        size: 3,
                        distance: "Cosine",
                    },
                },
            },
        });
    });


    describe("Qdrant client", () => {

        it("should initialize the Qdrant client", () => {
            expect(qdrantClient).toBeDefined();

            expect(qdrantClient.collectionExists).toBeDefined();
            expect(qdrantClient.createCollection).toBeDefined();
            expect(qdrantClient.getCollection).toBeDefined();
        });

        it("should export the correct conversation collection name", () => {
            expect(CONVERSATION_COLLECTION).toBe(
                "sightline_conversations"
            );
        });

    });


    describe("initializeQdrant", () => {

        it("should generate an embedding for dimension verification", async () => {
            await initializeQdrant();

            expect(mocks.embedQuery).toHaveBeenCalledWith(
                "sightline-ai-dimension-check"
            );
        });


        it("should throw an error when embedding service returns an empty vector", async () => {
            mocks.embedQuery.mockResolvedValue([]);

            await expect(
                initializeQdrant()
            ).rejects.toThrow(
                "Embedding service returned an empty vector."
            );

            expect(mocks.collectionExists).not.toHaveBeenCalled();
            expect(mocks.createCollection).not.toHaveBeenCalled();
            expect(mocks.getCollection).not.toHaveBeenCalled();
        });


        it("should create the conversation collection when it does not exist", async () => {
            mocks.collectionExists.mockResolvedValue({
                exists: false,
            });

            await initializeQdrant();

            expect(mocks.collectionExists).toHaveBeenCalledWith(
                CONVERSATION_COLLECTION
            );

            expect(mocks.createCollection).toHaveBeenCalledWith(
                CONVERSATION_COLLECTION,
                {
                    vectors: {
                        size: 3,
                        distance: "Cosine",
                    },
                }
            );
        });


        it("should not create the collection when it already exists", async () => {
            mocks.collectionExists.mockResolvedValue({
                exists: true,
            });

            await initializeQdrant();

            expect(mocks.createCollection).not.toHaveBeenCalled();
        });


        it("should verify the existing collection configuration", async () => {
            await initializeQdrant();

            expect(mocks.getCollection).toHaveBeenCalledWith(
                CONVERSATION_COLLECTION
            );
        });


        it("should complete successfully when vector dimensions match", async () => {
            mocks.embedQuery.mockResolvedValue([
                0.1,
                0.2,
                0.3,
                0.4,
            ]);

            mocks.getCollection.mockResolvedValue({
                config: {
                    params: {
                        vectors: {
                            size: 4,
                            distance: "Cosine",
                        },
                    },
                },
            });

            await expect(
                initializeQdrant()
            ).resolves.toBeUndefined();
        });


        it("should throw an error when vector dimensions do not match", async () => {
            mocks.getCollection.mockResolvedValue({
                config: {
                    params: {
                        vectors: {
                            size: 5,
                            distance: "Cosine",
                        },
                    },
                },
            });

            await expect(
                initializeQdrant()
            ).rejects.toThrow(
                "Qdrant vector dimension mismatch. Expected 3."
            );
        });


        it("should throw an error when collection uses named vectors", async () => {
            mocks.getCollection.mockResolvedValue({
                config: {
                    params: {
                        vectors: {
                            dense: {
                                size: 3,
                                distance: "Cosine",
                            },
                        },
                    },
                },
            });

            await expect(
                initializeQdrant()
            ).rejects.toThrow(
                "Qdrant vector dimension mismatch. Expected 3."
            );
        });


        it("should throw an error when vector configuration is an array", async () => {
            mocks.getCollection.mockResolvedValue({
                config: {
                    params: {
                        vectors: [
                            {
                                size: 3,
                                distance: "Cosine",
                            },
                        ],
                    },
                },
            });

            await expect(
                initializeQdrant()
            ).rejects.toThrow(
                "Qdrant vector dimension mismatch. Expected 3."
            );
        });


        it("should throw an error when vector configuration is undefined", async () => {
            mocks.getCollection.mockResolvedValue({
                config: {
                    params: {
                        vectors: undefined,
                    },
                },
            });

            await expect(
                initializeQdrant()
            ).rejects.toThrow(
                "Qdrant vector dimension mismatch. Expected 3."
            );
        });

    });

});