
import { embeddingQueue } from "../queues/embedding.queue.js";

export interface EmbeddingQueueMetrics {
    waiting: number;
    active: number;
    completed: number;
    failed: number;
    delayed: number;
    paused: number;
    waitingChildren: number;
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
        paused: counts.paused ?? 0,
        waitingChildren: counts["waiting-children"] ?? 0,
        timestamp: new Date().toISOString()
    };
}
