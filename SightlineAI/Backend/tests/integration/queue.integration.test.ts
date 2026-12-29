import {
    afterAll,
    beforeAll,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from "vitest";

vi.mock("../../src/services/memory.service.js", () => ({
    storeMessageEmbedding: vi.fn(),
}));

import { storeMessageEmbedding } from "../../src/services/memory.service.js";

import {
    embeddingQueue,
    addEmbeddingJob,
    type EmbeddingJobData,
} from "../../src/queues/embedding.queue.js";

import { startEmbeddingWorker } from "../../src/workers/embedding.worker.js";
import { startEmbeddingQueueEvents } from "../../src/queues/embedding.events.js";
import { disconnectQueueRedis } from "../../src/config/queueRedis.js";

import type { Worker } from "bullmq";
import type { QueueEvents } from "bullmq";

const uniqueId = `${Date.now()}`;

let worker: Worker<EmbeddingJobData>;
let queueEvents: QueueEvents;

function createJobData(
    messageId: string,
    overrides: Partial<EmbeddingJobData> = {}
): EmbeddingJobData {
    return {
        userId: `user-${uniqueId}`,
        conversationId: `conversation-${uniqueId}`,
        messageId,
        role: "user",
        content: "Integration testing of BullMQ embedding pipeline",
        createdAt: new Date().toISOString(),
        requestId: `request-${uniqueId}`,
        ...overrides,
    };
}

// FIX: The worker runs in the background, so a job from an earlier test
// can call the mock after a later test has started. Counting only the
// calls that belong to one specific message keeps every test isolated.
function callsFor(messageId: string) {
    return vi
        .mocked(storeMessageEmbedding)
        .mock.calls.filter(([payload]) => payload.messageId === messageId);
}

describe("BullMQ Embedding Queue Integration Tests", () => {
    beforeAll(async () => {
        await embeddingQueue.waitUntilReady();

        // Remove previous jobs from the isolated test queue.
        await embeddingQueue.obliterate({
            force: true,
        });

        queueEvents = startEmbeddingQueueEvents();
        await queueEvents.waitUntilReady();

        worker = startEmbeddingWorker();
        await worker.waitUntilReady();
    });

    beforeEach(() => {
        vi.mocked(storeMessageEmbedding).mockReset();
        vi.mocked(storeMessageEmbedding).mockResolvedValue(
            "integration-test-point-id"
        );
    });

    afterAll(async () => {
        if (worker) {
            await worker.close();
        }

        if (queueEvents) {
            await queueEvents.close();
        }

        await embeddingQueue.close();
        await disconnectQueueRedis();
    });

    describe("Job Enqueueing", () => {
        it("should successfully add an embedding job to the queue", async () => {
            const messageId = `enqueue-${uniqueId}`;
            const data = createJobData(messageId);

            await addEmbeddingJob(data);

            const job = await embeddingQueue.getJob(
                `embedding-${messageId}`
            );

            expect(job).toBeDefined();
            expect(job?.data.messageId).toBe(messageId);
            expect(job?.data.userId).toBe(data.userId);
            expect(job?.data.requestId).toBe(data.requestId);

            // FIX: Wait until the worker has finished this job, so its
            // mock call cannot leak into the next test.
            await job!.waitUntilFinished(queueEvents, 15000);
        });
    });

    describe("Worker Processing", () => {
        it("should process a queued job successfully", async () => {
            const messageId = `success-${uniqueId}`;
            const data = createJobData(messageId);

            await addEmbeddingJob(data);

            const job = await embeddingQueue.getJob(
                `embedding-${messageId}`
            );

            expect(job).toBeDefined();

            const result = await job!.waitUntilFinished(
                queueEvents,
                15000
            );

            expect(result).toBeNull();

            expect(callsFor(messageId)).toHaveLength(1);

            expect(storeMessageEmbedding).toHaveBeenCalledWith(
                expect.objectContaining({
                    userId: data.userId,
                    conversationId: data.conversationId,
                    messageId: data.messageId,
                    role: data.role,
                    content: data.content,
                })
            );

            expect(await job!.getState()).toBe("completed");
        });

        it("should emit a completed event after successful processing", async () => {
            const messageId = `event-completed-${uniqueId}`;
            const expectedJobId = `embedding-${messageId}`;

            const completedEvent = new Promise<string>((resolve) => {
                queueEvents.once("completed", ({ jobId }) => {
                    if (jobId === expectedJobId) {
                        resolve(jobId);
                    }
                });
            });

            await addEmbeddingJob(createJobData(messageId));

            await expect(completedEvent).resolves.toBe(expectedJobId);
        });
    });

    describe("Retry Mechanism", () => {
        it("should retry a failed job and complete it after a successful attempt", async () => {
            const messageId = `retry-${uniqueId}`;
            let attempts = 0;

            vi.mocked(storeMessageEmbedding).mockImplementation(
                async () => {
                    attempts++;

                    if (attempts === 1) {
                        throw new Error("Temporary embedding failure");
                    }

                    return "retry-success-point";
                }
            );

            await addEmbeddingJob(createJobData(messageId));

            const job = await embeddingQueue.getJob(
                `embedding-${messageId}`
            );

            expect(job).toBeDefined();

            await job!.waitUntilFinished(queueEvents, 15000);

            expect(attempts).toBe(2);
            expect(await job!.getState()).toBe("completed");
        });

        it("should mark a job as failed after exhausting all retry attempts", async () => {
            const messageId = `permanent-failure-${uniqueId}`;

            vi.mocked(storeMessageEmbedding).mockRejectedValue(
                new Error("Permanent embedding failure")
            );

            const data = createJobData(messageId);

            await embeddingQueue.add(
                "generate-embedding",
                data,
                {
                    jobId: `embedding-${messageId}`,
                    attempts: 2,
                    backoff: {
                        type: "fixed",
                        delay: 50,
                    },
                    removeOnFail: false,
                }
            );

            const job = await embeddingQueue.getJob(
                `embedding-${messageId}`
            );

            expect(job).toBeDefined();

            await expect(
                job!.waitUntilFinished(queueEvents, 15000)
            ).rejects.toThrow();

            expect(callsFor(messageId)).toHaveLength(2);
            expect(await job!.getState()).toBe("failed");
        });

        it("should emit a failed event after retry exhaustion", async () => {
            const messageId = `event-failed-${uniqueId}`;
            const expectedJobId = `embedding-${messageId}`;

            vi.mocked(storeMessageEmbedding).mockRejectedValue(
                new Error("Queue event failure test")
            );

            const failedEvent = new Promise<string>((resolve) => {
                queueEvents.once("failed", ({ jobId }) => {
                    if (jobId === expectedJobId) {
                        resolve(jobId);
                    }
                });
            });

            await embeddingQueue.add(
                "generate-embedding",
                createJobData(messageId),
                {
                    jobId: expectedJobId,
                    attempts: 1,
                    removeOnFail: false,
                }
            );

            await expect(failedEvent).resolves.toBe(expectedJobId);
        });
    });

    describe("Duplicate Job Protection", () => {
        it("should not create a second job for the same message ID", async () => {
            const messageId = `duplicate-${uniqueId}`;
            const data = createJobData(messageId);

            await addEmbeddingJob(data);

            const firstJob = await embeddingQueue.getJob(
                `embedding-${messageId}`
            );

            expect(firstJob).toBeDefined();

            await firstJob!.waitUntilFinished(queueEvents, 15000);

            await addEmbeddingJob(data);

            const secondJob = await embeddingQueue.getJob(
                `embedding-${messageId}`
            );

            expect(secondJob).toBeDefined();
            expect(secondJob!.id).toBe(firstJob!.id);

            expect(callsFor(messageId)).toHaveLength(1);
        });
    });
});