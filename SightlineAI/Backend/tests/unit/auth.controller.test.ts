
/// <reference path="../../src/types/express.d.ts" />

import {
    beforeEach,
    describe,
    expect,
    it,
    vi
} from "vitest";

import type { Request, Response, NextFunction } from "express";

const {
    registerUserMock,
    loginUserMock,
    getCurrentUserMock,
    revokeTokenMock
} = vi.hoisted(() => ({
    registerUserMock: vi.fn(),
    loginUserMock: vi.fn(),
    getCurrentUserMock: vi.fn(),
    revokeTokenMock: vi.fn()
}));

vi.mock("../../src/services/auth.service.js", () => ({
    registerUser: registerUserMock,
    loginUser: loginUserMock,
    getCurrentUser: getCurrentUserMock,
    revokeToken: revokeTokenMock
}));

import {
    signUp,
    login,
    getMe,
    logout
} from "../../src/controllers/auth.controller.js";

import { AppError } from "../../src/utils/AppError.js";

describe("Authentication Controller", () => {

    let req: Request;
    let res: Response;
    let next: NextFunction;

    let statusMock: ReturnType<typeof vi.fn>;
    let jsonMock: ReturnType<typeof vi.fn>;

    beforeEach(() => {
        vi.clearAllMocks();

        statusMock = vi.fn().mockReturnThis();
        jsonMock = vi.fn();

        req = {
            body: {}
        } as Request;

        res = {
            status: statusMock,
            json: jsonMock
        } as unknown as Response;

        next = vi.fn();
    });

    it("should register a user successfully", async () => {
        const user = {
            id: "user-123",
            name: "Test User",
            email: "test@example.com"
        };

        req.body = {
            name: "Test User",
            email: "test@example.com",
            password: "SecurePassword123!"
        };

        registerUserMock.mockResolvedValue(user);

        await signUp(req, res, next);

        expect(registerUserMock).toHaveBeenCalledWith(
            "Test User",
            "test@example.com",
            "SecurePassword123!"
        );

        expect(statusMock).toHaveBeenCalledWith(201);

        expect(jsonMock).toHaveBeenCalledWith({
            success: true,
            message: "User registered successfully",
            data: user
        });
    });

    it("should forward registration errors to next", async () => {
        const error = new AppError("Email already exists", 409);

        req.body = {
            name: "Test User",
            email: "test@example.com",
            password: "SecurePassword123!"
        };

        registerUserMock.mockRejectedValue(error);

        await signUp(req, res, next);

        expect(next).toHaveBeenCalledWith(error);
    });

    it("should login a user successfully", async () => {
        const user = {
            id: "user-123",
            email: "test@example.com",
            token: "test-jwt-token"
        };

        req.body = {
            email: "test@example.com",
            password: "SecurePassword123!"
        };

        loginUserMock.mockResolvedValue(user);

        await login(req, res, next);

        expect(loginUserMock).toHaveBeenCalledWith(
            "test@example.com",
            "SecurePassword123!"
        );

        expect(statusMock).toHaveBeenCalledWith(200);

        expect(jsonMock).toHaveBeenCalledWith({
            success: true,
            message: "Login succesfull",
            data: user
        });
    });

    it("should forward login errors to next", async () => {
        const error = new AppError("Invalid credentials", 401);

        req.body = {
            email: "test@example.com",
            password: "WrongPassword123!"
        };

        loginUserMock.mockRejectedValue(error);

        await login(req, res, next);

        expect(next).toHaveBeenCalledWith(error);
    });

    it("should fetch the current user's profile", async () => {
        const user = {
            id: "user-123",
            name: "Test User",
            email: "test@example.com"
        };

        req.user = {
            id: "user-123",
            tokenId: "token-123",
            expiresAt: new Date(),
            role: "user"
        };

        getCurrentUserMock.mockResolvedValue(user);

        await getMe(req, res);

        expect(getCurrentUserMock).toHaveBeenCalledWith("user-123");

        expect(statusMock).toHaveBeenCalledWith(200);

        expect(jsonMock).toHaveBeenCalledWith({
            success: true,
            message: "User profile fetched successfully",
            data: user
        });
    });

    it("should reject profile requests without an authenticated user", async () => {
        await expect(getMe(req, res)).rejects.toThrow(
            "User not found"
        );

        expect(getCurrentUserMock).not.toHaveBeenCalled();
    });

    it("should logout the user and revoke the current token", async () => {
        const expiresAt = new Date();

        req.user = {
            id: "user-123",
            tokenId: "token-123",
            expiresAt,
            role: "user"
        };

        revokeTokenMock.mockResolvedValue(undefined);

        await logout(req, res);

        expect(revokeTokenMock).toHaveBeenCalledWith(
            "token-123",
            expiresAt
        );

        expect(statusMock).toHaveBeenCalledWith(200);

        expect(jsonMock).toHaveBeenCalledWith({
            success: true,
            message: "Logged out successfully"
        });
    });

    it("should reject logout requests without an authenticated user", async () => {
        await expect(logout(req, res)).rejects.toThrow(
            "Authentication required"
        );

        expect(revokeTokenMock).not.toHaveBeenCalled();
    });

});
