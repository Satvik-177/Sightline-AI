import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
    getJobCounts: vi.fn(),
    ping: vi.fn(),
    isPaused: vi.fn(),
    isEmbeddingWorkerRunning: vi.fn(),
}));

vi.mock("../../src/queues/embedding.queue.js", () => ({
    embeddingQueue: {
        getJobCounts: mocks.getJobCounts,
        isPaused: mocks.isPaused,
    },
}));

vi.mock("../../src/config/queueRedis.js", () => ({
    queueRedis: {
        ping: mocks.ping,
    },
}));

vi.mock("../../src/workers/embedding.worker.js", () => ({
    isEmbeddingWorkerRunning: mocks.isEmbeddingWorkerRunning,
}));

import {
    getEmbeddingQueueMetrics,
    getEmbeddingQueueHealth,
} from "../../src/services/queue-monitoring.service.js";


describe("queue-monitoring.service", () => {

    beforeEach(() => {
        vi.clearAllMocks();

        mocks.getJobCounts.mockResolvedValue({
            waiting: 5,
            active: 2,
            completed: 10,
            failed: 1,
            delayed: 3,
            "waiting-children": 4,
        });

        mocks.ping.mockResolvedValue("PONG");

        mocks.isPaused.mockResolvedValue(false);

        mocks.isEmbeddingWorkerRunning.mockReturnValue(true);
    });


    describe("getEmbeddingQueueMetrics", () => {

        it("should return all embedding queue metrics", async () => {
            const result = await getEmbeddingQueueMetrics();

            expect(result).toEqual({
                waiting: 5,
                active: 2,
                completed: 10,
                failed: 1,
                delayed: 3,
                waitingChildren: 4,
                timestamp: expect.any(String),
            });
        });


        it("should request all required job states", async () => {
            await getEmbeddingQueueMetrics();

            expect(mocks.getJobCounts).toHaveBeenCalledWith(
                "waiting",
                "active",
                "completed",
                "failed",
                "delayed",
                "waiting-children"
            );
        });


        it("should default missing job counts to zero", async () => {
            mocks.getJobCounts.mockResolvedValue({});

            const result = await getEmbeddingQueueMetrics();

            expect(result).toMatchObject({
                waiting: 0,
                active: 0,
                completed: 0,
                failed: 0,
                delayed: 0,
                waitingChildren: 0,
            });
        });


        it("should return a valid ISO timestamp", async () => {
            const result = await getEmbeddingQueueMetrics();

            expect(new Date(result.timestamp).toISOString()).toBe(
                result.timestamp
            );
        });


        it("should propagate errors when fetching queue metrics fails", async () => {
            mocks.getJobCounts.mockRejectedValue(
                new Error("Queue unavailable")
            );

            await expect(
                getEmbeddingQueueMetrics()
            ).rejects.toThrow("Queue unavailable");
        });

    });


    describe("getEmbeddingQueueHealth", () => {

        it("should return healthy status when all components are operational", async () => {
            const result = await getEmbeddingQueueHealth();

            expect(result).toEqual({
                status: "healthy",
                redis: "connected",
                queue: "running",
                worker: "running",
                metrics: {
                    waiting: 5,
                    active: 2,
                    completed: 10,
                    failed: 1,
                    delayed: 3,
                    waitingChildren: 4,
                },
                timestamp: expect.any(String),
            });
        });


        it("should return degraded status when Redis is unavailable", async () => {
            mocks.ping.mockRejectedValue(
                new Error("Redis connection failed")
            );

            const result = await getEmbeddingQueueHealth();

            expect(result.status).toBe("degraded");
            expect(result.redis).toBe("unavailable");
        });


        it("should return degraded status when Redis does not return PONG", async () => {
            mocks.ping.mockResolvedValue("INVALID");

            const result = await getEmbeddingQueueHealth();

            expect(result.status).toBe("degraded");
            expect(result.redis).toBe("unavailable");
        });


        it("should return paused queue status when queue is paused", async () => {
            mocks.isPaused.mockResolvedValue(true);

            const result = await getEmbeddingQueueHealth();

            expect(result.status).toBe("degraded");
            expect(result.queue).toBe("paused");
        });


        it("should return unavailable queue status when queue check fails", async () => {
            mocks.isPaused.mockRejectedValue(
                new Error("Queue check failed")
            );

            const result = await getEmbeddingQueueHealth();

            expect(result.status).toBe("degraded");
            expect(result.queue).toBe("unavailable");
        });


        it("should return stopped worker status when worker is not running", async () => {
            mocks.isEmbeddingWorkerRunning.mockReturnValue(false);

            const result = await getEmbeddingQueueHealth();

            expect(result.status).toBe("degraded");
            expect(result.worker).toBe("stopped");
        });


        it("should return null metrics when fetching job counts fails", async () => {
            mocks.getJobCounts.mockRejectedValue(
                new Error("Unable to fetch job counts")
            );

            const result = await getEmbeddingQueueHealth();

            expect(result.status).toBe("degraded");
            expect(result.metrics).toBeNull();
        });


        it("should default missing job counts to zero in health metrics", async () => {
            mocks.getJobCounts.mockResolvedValue({});

            const result = await getEmbeddingQueueHealth();

            expect(result.metrics).toEqual({
                waiting: 0,
                active: 0,
                completed: 0,
                failed: 0,
                delayed: 0,
                waitingChildren: 0,
            });
        });


        it("should report multiple unavailable components together", async () => {
            mocks.ping.mockRejectedValue(
                new Error("Redis unavailable")
            );

            mocks.isPaused.mockRejectedValue(
                new Error("Queue unavailable")
            );

            mocks.getJobCounts.mockRejectedValue(
                new Error("Metrics unavailable")
            );

            mocks.isEmbeddingWorkerRunning.mockReturnValue(false);

            const result = await getEmbeddingQueueHealth();

            expect(result).toMatchObject({
                status: "degraded",
                redis: "unavailable",
                queue: "unavailable",
                worker: "stopped",
                metrics: null,
            });
        });


        it("should return a valid ISO timestamp", async () => {
            const result = await getEmbeddingQueueHealth();

            expect(new Date(result.timestamp).toISOString()).toBe(
                result.timestamp
            );
        });

    });

});