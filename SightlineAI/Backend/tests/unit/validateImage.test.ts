
import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi
} from "vitest";

import type { Request, Response, NextFunction } from "express";

import { validateImage } from "../../src/middleware/validate-image.middleware.js";

describe("Image Validation Middleware", () => {

    beforeEach(() => {
        vi.spyOn(console, "log").mockImplementation(() => {});
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    function createRequest(
        mimetype: string,
        buffer: Buffer
    ): Request {
        return {
            file: {
                mimetype,
                buffer,
                originalname: "test-image",
                size: buffer.length,
            },
        } as unknown as Request;
    }

    it("should reject requests without an uploaded image", () => {
        const req = {
            file: undefined,
        } as unknown as Request;

        const next = vi.fn();

        validateImage(req, {} as Response, next as NextFunction);

        expect(next).toHaveBeenCalledWith(
            expect.objectContaining({
                message: "Image upload is required",
                statusCode: 400,
            })
        );
    });

    it("should accept a valid JPEG image", () => {
        const buffer = Buffer.from([
            0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10
        ]);

        const req = createRequest("image/jpeg", buffer);
        const next = vi.fn();

        validateImage(req, {} as Response, next as NextFunction);

        expect(next).toHaveBeenCalledOnce();
        expect(next).toHaveBeenCalledWith();
    });

    it("should accept a valid PNG image", () => {
        const buffer = Buffer.from([
            0x89, 0x50, 0x4e, 0x47,
            0x0d, 0x0a, 0x1a, 0x0a
        ]);

        const req = createRequest("image/png", buffer);
        const next = vi.fn();

        validateImage(req, {} as Response, next as NextFunction);

        expect(next).toHaveBeenCalledOnce();
        expect(next).toHaveBeenCalledWith();
    });

    it("should accept a valid WebP image", () => {
        const buffer = Buffer.from("RIFF1234WEBP", "ascii");

        const req = createRequest("image/webp", buffer);
        const next = vi.fn();

        validateImage(req, {} as Response, next as NextFunction);

        expect(next).toHaveBeenCalledOnce();
        expect(next).toHaveBeenCalledWith();
    });

    it("should reject images with invalid signatures", () => {
        const buffer = Buffer.from("INVALID IMAGE CONTENT");

        const req = createRequest("image/jpeg", buffer);
        const next = vi.fn();

        validateImage(req, {} as Response, next as NextFunction);

        expect(next).toHaveBeenCalledWith(
            expect.objectContaining({
                message: "Invalid image file. Only valid JPEG, PNG and WebP images are allowed.",
                statusCode: 400,
            })
        );
    });

    it("should reject unsupported image MIME types", () => {
        const buffer = Buffer.from("some file content");

        const req = createRequest("image/gif", buffer);
        const next = vi.fn();

        validateImage(req, {} as Response, next as NextFunction);

        expect(next).toHaveBeenCalledWith(
            expect.objectContaining({
                statusCode: 400,
            })
        );
    });

});
