import { getEmbeddingQueueMetrics, getEmbeddingQueueHealth } from "../services/queue-monitoring.service.js";
export async function getQueueMetrics(_req, res, next) {
    try {
        const metrics = await getEmbeddingQueueMetrics();
        res.status(200).json({
            success: true,
            data: metrics
        });
    }
    catch (error) {
        next(error);
    }
}
export async function getQueueHealth(_req, res, next) {
    try {
        const health = await getEmbeddingQueueHealth();
        res.status(200).json({
            success: true,
            data: health
        });
    }
    catch (error) {
        next(error);
    }
}
//# sourceMappingURL=queue-monitoring.controller.js.map