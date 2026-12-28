
import { describe, it, expect, vi, beforeEach } from "vitest";
import type { Request, Response, NextFunction } from "express";

const { loggerErrorMock } = vi.hoisted(() => ({
    loggerErrorMock: vi.fn(),
}));

vi.mock("../../src/utils/logger.js", () => ({
    logger: {
        error: loggerErrorMock,
    },
}));

import { errorHandler } from "../../src/middleware/errorHandler.js";
import { AppError } from "../../src/utils/AppError.js";

describe("Centralized Error Handler", () => {

    let req: Request;
    let res: Response;
    let next: NextFunction;

    let statusMock: ReturnType<typeof vi.fn>;
    let jsonMock: ReturnType<typeof vi.fn>;

    beforeEach(() => {
        vi.clearAllMocks();

        req = {
            method: "GET",
            originalUrl: "/api/users",
        } as Request;

        statusMock = vi.fn().mockReturnThis();
        jsonMock = vi.fn();

        res = {
            status: statusMock,
            json: jsonMock,
        } as unknown as Response;

        next = vi.fn();
    });

    it("should handle AppError with its original status and message", () => {
        const error = new AppError("User not found", 404);

        errorHandler(error, req, res, next);

        expect(statusMock).toHaveBeenCalledWith(404);

        expect(jsonMock).toHaveBeenCalledWith({
            success: false,
            status: "fail",
            message: "User not found",
        });
    });

    it("should return 500 for a normal JavaScript error", () => {
        const error = new Error("Database connection failed");

        errorHandler(error, req, res, next);

        expect(statusMock).toHaveBeenCalledWith(500);

        expect(jsonMock).toHaveBeenCalledWith({
            success: false,
            status: "error",
            message: "Internal Server error",
        });
    });

    it("should log the error with request method and URL", () => {
        const error = new Error("Something went wrong");

        errorHandler(error, req, res, next);

        expect(loggerErrorMock).toHaveBeenCalledWith(
            expect.objectContaining({
                err: error,
                method: "GET",
                url: "/api/users",
            }),
            "Internal Server error"
        );
    });

    it("should return fail status for a 4xx AppError", () => {
        const error = new AppError("Unauthorized", 401);

        errorHandler(error, req, res, next);

        expect(jsonMock).toHaveBeenCalledWith({
            success: false,
            status: "fail",
            message: "Unauthorized",
        });
    });

});
