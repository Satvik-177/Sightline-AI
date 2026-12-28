
/// <reference path="../../src/types/express.d.ts" />

import { describe, it, expect, vi } from "vitest";
import type { Request, Response, NextFunction } from "express";

import { restrictTo } from "../../src/middleware/authorize.middleware.js";

describe("Authorization Middleware", () => {

    function createRequest(role?: "user" | "admin"): Request {
        return {
            user: role
                ? {
                    id: "user-123",
                    tokenId: "token-123",
                    expiresAt: new Date(),
                    role,
                }
                : undefined,
        } as Request;
    }

    it("should reject requests without an authenticated user", () => {
        const middleware = restrictTo("admin");

        const req = createRequest();
        const next = vi.fn();

        middleware(req, {} as Response, next as NextFunction);

        expect(next).toHaveBeenCalledWith(
            expect.objectContaining({
                message: "Authentication required",
                statusCode: 401,
            })
        );
    });

    it("should reject users without the required role", () => {
        const middleware = restrictTo("admin");

        const req = createRequest("user");
        const next = vi.fn();

        middleware(req, {} as Response, next as NextFunction);

        expect(next).toHaveBeenCalledWith(
            expect.objectContaining({
                message: "You do not have permission to perform this action",
                statusCode: 403,
            })
        );
    });

    it("should allow users with the required role", () => {
        const middleware = restrictTo("admin");

        const req = createRequest("admin");
        const next = vi.fn();

        middleware(req, {} as Response, next as NextFunction);

        expect(next).toHaveBeenCalledOnce();
        expect(next).toHaveBeenCalledWith();
    });

    it("should allow multiple permitted roles", () => {
        const middleware = restrictTo("user", "admin");

        const req = createRequest("user");
        const next = vi.fn();

        middleware(req, {} as Response, next as NextFunction);

        expect(next).toHaveBeenCalledOnce();
        expect(next).toHaveBeenCalledWith();
    });

    it("should reject roles outside the permitted role list", () => {
        const middleware = restrictTo("admin", "moderator");

        const req = createRequest("user");
        const next = vi.fn();

        middleware(req, {} as Response, next as NextFunction);

        expect(next).toHaveBeenCalledWith(
            expect.objectContaining({
                statusCode: 403,
            })
        );
    });

});
