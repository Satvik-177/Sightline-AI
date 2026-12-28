/// <reference path="../../src/types/express.d.ts" />

import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

import { protect } from "../../src/middleware/auth.middleware.js";
import { AppError } from "../../src/utils/AppError.js";
import { env } from "../../src/config/env.js";

const { findOneMock, findByIdMock, selectMock } = vi.hoisted(() => ({
    findOneMock: vi.fn(),
    findByIdMock: vi.fn(),
    selectMock: vi.fn(),
}));

vi.mock("../../src/Models/RevokedToken.js", () => ({
    RevokedToken: {
        findOne: findOneMock,
    },
}));

vi.mock("../../src/Models/User.js", () => ({
    User: {
        findById: findByIdMock,
    },
}));

describe("Authentication Middleware", () => {

    beforeEach(() => {
        vi.clearAllMocks();

        findOneMock.mockResolvedValue(null);

        selectMock.mockResolvedValue({
            role: "user",
        });

        findByIdMock.mockReturnValue({
            select: selectMock,
        });
    });

    function createRequest(authorization?: string): Request {
        return {
            headers: authorization ? { authorization } : {},
        } as Request;
    }

    function createToken(payload: object = {
        sub: "user-123",
        jti: "token-123",
    }): string {
        return jwt.sign(payload, env.JWT_SECRET, {
            expiresIn: "1h",
        });
    }

    it("should reject requests without an authorization header", async () => {
        const req = createRequest();
        const next = vi.fn();

        await protect(req, {} as Response, next as NextFunction);

        expect(next).toHaveBeenCalledWith(
            expect.objectContaining({
                message: "Authentication required",
                statusCode: 401,
            })
        );
    });

    it("should reject an invalid JWT token", async () => {
        const req = createRequest("Bearer invalid-token");
        const next = vi.fn();

        await protect(req, {} as Response, next as NextFunction);

        expect(next).toHaveBeenCalledWith(
            expect.objectContaining({
                message: "Invalid or expired token",
                statusCode: 401,
            })
        );
    });

    it("should reject tokens with invalid claims", async () => {
        const token = createToken({
            sub: "user-123",
        });

        const req = createRequest(`Bearer ${token}`);
        const next = vi.fn();

        await protect(req, {} as Response, next as NextFunction);

        expect(next).toHaveBeenCalledWith(
            expect.objectContaining({
                message: "JWT claims are invalid",
                statusCode: 401,
            })
        );
    });

    it("should reject revoked tokens", async () => {
        const token = createToken();

        findOneMock.mockResolvedValue({
            jti: "token-123",
        });

        const req = createRequest(`Bearer ${token}`);
        const next = vi.fn();

        await protect(req, {} as Response, next as NextFunction);

        expect(findOneMock).toHaveBeenCalledWith({
            jti: "token-123",
        });

        expect(next).toHaveBeenCalledWith(
            expect.objectContaining({
                message: "Token has been revoked",
                statusCode: 401,
            })
        );
    });

    it("should reject requests when the user no longer exists", async () => {
        const token = createToken();

        selectMock.mockResolvedValue(null);

        const req = createRequest(`Bearer ${token}`);
        const next = vi.fn();

        await protect(req, {} as Response, next as NextFunction);

        expect(findByIdMock).toHaveBeenCalledWith("user-123");

        expect(next).toHaveBeenCalledWith(
            expect.objectContaining({
                message: "User no longer exists",
                statusCode: 401,
            })
        );
    });

    it("should authenticate a valid user and populate req.user", async () => {
        const token = createToken();

        const req = createRequest(`Bearer ${token}`);
        const next = vi.fn();

        await protect(req, {} as Response, next as NextFunction);

        expect(req.user).toEqual({
            id: "user-123",
            tokenId: "token-123",
            expiresAt: expect.any(Date),
            role: "user",
        });

        expect(next).toHaveBeenCalledOnce();
        expect(next).toHaveBeenCalledWith();
    });

});
