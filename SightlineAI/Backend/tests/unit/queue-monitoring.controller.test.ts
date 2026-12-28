
import {
    beforeEach,
    describe,
    expect,
    it,
    vi
} from "vitest";

import type { Request, Response, NextFunction } from "express";

const {
    getEmbeddingQueueMetricsMock,
    getEmbeddingQueueHealthMock
} = vi.hoisted(() => ({
    getEmbeddingQueueMetricsMock: vi.fn(),
    getEmbeddingQueueHealthMock: vi.fn()
}));

vi.mock("../../src/services/queue-monitoring.service.js", () => ({
    getEmbeddingQueueMetrics: getEmbeddingQueueMetricsMock,
    getEmbeddingQueueHealth: getEmbeddingQueueHealthMock
}));

import {
    getQueueMetrics,
    getQueueHealth
} from "../../src/controllers/queue-monitoring.controller.js";


describe("Queue Monitoring Controller", () => {

    let req: Request;
    let res: Response;
    let next: NextFunction;

    let statusMock: ReturnType<typeof vi.fn>;
    let jsonMock: ReturnType<typeof vi.fn>;

    beforeEach(() => {
        vi.clearAllMocks();

        req = {} as Request;

        statusMock = vi.fn().mockReturnThis();
        jsonMock = vi.fn();

        res = {
            status: statusMock,
            json: jsonMock
        } as unknown as Response;

        next = vi.fn();
    });


    describe("getQueueMetrics", () => {

        it("should return queue metrics successfully", async () => {
            const metrics = {
                waiting: 5,
                active: 2,
                completed: 100,
                failed: 3
            };

            getEmbeddingQueueMetricsMock.mockResolvedValue(metrics);

            await getQueueMetrics(req, res, next);

            expect(getEmbeddingQueueMetricsMock).toHaveBeenCalledOnce();

            expect(statusMock).toHaveBeenCalledWith(200);

            expect(jsonMock).toHaveBeenCalledWith({
                success: true,
                data: metrics
            });

            expect(next).not.toHaveBeenCalled();
        });


        it("should forward queue metrics service errors", async () => {
            const error = new Error("Unable to fetch queue metrics");

            getEmbeddingQueueMetricsMock.mockRejectedValue(error);

            await getQueueMetrics(req, res, next);

            expect(next).toHaveBeenCalledWith(error);
            expect(statusMock).not.toHaveBeenCalled();
        });

    });


    describe("getQueueHealth", () => {

        it("should return queue health successfully", async () => {
            const health = {
                status: "healthy",
                redisConnected: true,
                workerRunning: true
            };

            getEmbeddingQueueHealthMock.mockResolvedValue(health);

            await getQueueHealth(req, res, next);

            expect(getEmbeddingQueueHealthMock).toHaveBeenCalledOnce();

            expect(statusMock).toHaveBeenCalledWith(200);

            expect(jsonMock).toHaveBeenCalledWith({
                success: true,
                data: health
            });

            expect(next).not.toHaveBeenCalled();
        });


        it("should forward queue health service errors", async () => {
            const error = new Error("Unable to fetch queue health");

            getEmbeddingQueueHealthMock.mockRejectedValue(error);

            await getQueueHealth(req, res, next);

            expect(next).toHaveBeenCalledWith(error);
            expect(statusMock).not.toHaveBeenCalled();
        });

    });

});
