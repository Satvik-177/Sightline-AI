import type { Request, Response, NextFunction } from "express";

import { getEmbeddingQueueMetrics } from "../services/queue-monitoring.service.js";

export async function getQueueMetrics(
    _req: Request,
    res: Response,
    next: NextFunction
): Promise<void> {
    try {
        const metrics = await getEmbeddingQueueMetrics();

        res.status(200).json({
            success: true,
            data: metrics
        });
    } catch (error) {
        next(error);
    }
}