
import { describe, it, expect, vi } from "vitest";
import type { Request, Response, NextFunction } from "express";
import { z } from "zod";

import { validateRequest } from "../../src/middleware/validateRequest.js";

describe("Request Validation Middleware", () => {

    function createRequest(body: unknown): Request {
        return {
            body,
        } as Request;
    }

    it("should reject requests with invalid data", () => {
        const schema = z.object({
            email: z.string().email(),
        });

        const middleware = validateRequest(schema);

        const req = createRequest({
            email: "invalid-email",
        });

        const next = vi.fn();

        middleware(req, {} as Response, next as NextFunction);

        expect(next).toHaveBeenCalledWith(
            expect.objectContaining({
                statusCode: 400,
            })
        );
    });

    it("should provide validation error messages", () => {
        const schema = z.object({
            email: z.string().email("Invalid email address"),
        });

        const middleware = validateRequest(schema);

        const req = createRequest({
            email: "invalid-email",
        });

        const next = vi.fn();

        middleware(req, {} as Response, next as NextFunction);

        expect(next.mock.calls[0][0].message).toContain(
            "Invalid email address"
        );
    });

    it("should allow requests with valid data", () => {
        const schema = z.object({
            email: z.string().email(),
            age: z.number(),
        });

        const middleware = validateRequest(schema);

        const req = createRequest({
            email: "test@example.com",
            age: 25,
        });

        const next = vi.fn();

        middleware(req, {} as Response, next as NextFunction);

        expect(next).toHaveBeenCalledOnce();
        expect(next).toHaveBeenCalledWith();
    });

    it("should replace request body with validated data", () => {
        const schema = z.object({
            name: z.string().trim(),
        });

        const req = createRequest({
            name: "  Satvik  ",
        });

        const next = vi.fn();

        validateRequest(schema)(
            req,
            {} as Response,
            next as NextFunction
        );

        expect(req.body).toEqual({
            name: "Satvik",
        });
    });

    it("should combine multiple validation error messages", () => {
        const schema = z.object({
            email: z.string().email("Invalid email"),
            age: z.number("Age must be a number"),
        });

        const req = createRequest({
            email: "wrong",
            age: "twenty",
        });

        const next = vi.fn();

        validateRequest(schema)(
            req,
            {} as Response,
            next as NextFunction
        );

        const error = next.mock.calls[0][0];

        expect(error.statusCode).toBe(400);
        expect(error.message).toContain("Invalid email");
        expect(error.message).toContain("Age must be a number");
    });

});
