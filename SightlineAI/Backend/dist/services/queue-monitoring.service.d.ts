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
export declare function getEmbeddingQueueMetrics(): Promise<EmbeddingQueueMetrics>;
export declare function getEmbeddingQueueHealth(): Promise<EmbeddingQueueHealth>;
//# sourceMappingURL=queue-monitoring.service.d.ts.map