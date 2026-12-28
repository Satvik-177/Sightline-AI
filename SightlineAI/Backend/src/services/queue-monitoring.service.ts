import { embeddingQueue } from "../queues/embedding.queue.js";
import { queueRedis } from "../config/queueRedis.js";
import { isEmbeddingWorkerRunning } from "../workers/embedding.worker.js";

export interface EmbeddingQueueMetrics {
    waiting: number;
    active: number;
    completed: number;
    failed: number;
    delayed: number;
    waitingChildren: number;
    timestamp: string;
}

export interface EmbeddingQueueHealth {
    status: "healthy" | "degraded";
    redis: "connected" | "unavailable";
    queue: "running" | "paused" | "unavailable";
    worker: "running" | "stopped";
    metrics: Omit<EmbeddingQueueMetrics, "timestamp"> | null;
    timestamp: string;
}

export async function getEmbeddingQueueMetrics(): Promise<EmbeddingQueueMetrics> {

    const counts = await embeddingQueue.getJobCounts(
        "waiting",
        "active",
        "completed",
        "failed",
        "delayed",
        "waiting-children"
    );

    return {
        waiting: counts.waiting ?? 0,
        active: counts.active ?? 0,
        completed: counts.completed ?? 0,
        failed: counts.failed ?? 0,
        delayed: counts.delayed ?? 0,
        waitingChildren: counts["waiting-children"] ?? 0,
        timestamp: new Date().toISOString()
    };
}

export async function getEmbeddingQueueHealth(): Promise<EmbeddingQueueHealth> {

    const [
        redisResult,
        pausedResult,
        countsResult
    ] = await Promise.allSettled([
        queueRedis.ping(),
        embeddingQueue.isPaused(),
        embeddingQueue.getJobCounts(
            "waiting",
            "active",
            "completed",
            "failed",
            "delayed",
            "waiting-children"
        )
    ]);

    const redisConnected =
        redisResult.status === "fulfilled" &&
        redisResult.value === "PONG";

    const queueAvailable =
        pausedResult.status === "fulfilled";

    const queuePaused =
        queueAvailable && pausedResult.value;

    const countsAvailable =
        countsResult.status === "fulfilled";

    const workerRunning = isEmbeddingWorkerRunning();

    const metrics = countsAvailable
        ? {
            waiting: countsResult.value.waiting ?? 0,
            active: countsResult.value.active ?? 0,
            completed: countsResult.value.completed ?? 0,
            failed: countsResult.value.failed ?? 0,
            delayed: countsResult.value.delayed ?? 0,
            waitingChildren: countsResult.value["waiting-children"] ?? 0
        }
        : null;

    const healthy =
        redisConnected &&
        queueAvailable &&
        !queuePaused &&
        countsAvailable &&
        workerRunning;

    return {
        status: healthy ? "healthy" : "degraded",

        redis: redisConnected
            ? "connected"
            : "unavailable",

        queue: queueAvailable
            ? queuePaused
                ? "paused"
                : "running"
            : "unavailable",

        worker: workerRunning
            ? "running"
            : "stopped",

        metrics,

        timestamp: new Date().toISOString()
    };
}
