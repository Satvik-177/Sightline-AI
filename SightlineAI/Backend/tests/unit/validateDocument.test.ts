
/// <reference path="../../src/types/express.d.ts" />

import { describe, it, expect, vi } from "vitest";
import type { Request, Response, NextFunction } from "express";

import { validateDocument } from "../../src/middleware/validate-document.middleware.js";

const PDF_MIME_TYPE = "application/pdf";

const DOCX_MIME_TYPE =
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

describe("Document Validation Middleware", () => {

    function createRequest(
        mimetype: string,
        buffer: Buffer
    ): Request {
        return {
            file: {
                mimetype,
                buffer,
            },
        } as unknown as Request;
    }

    it("should reject requests without an uploaded document", () => {
        const req = {
    file: undefined,
} as unknown as Request;
        const next = vi.fn();

        validateDocument(req, {} as Response, next as NextFunction);

        expect(next).toHaveBeenCalledWith(
            expect.objectContaining({
                message: "Document upload is required.",
                statusCode: 400,
            })
        );
    });

    it("should accept a valid PDF document", () => {
        const buffer = Buffer.from("%PDF-1.7 test document");

        const req = createRequest(PDF_MIME_TYPE, buffer);
        const next = vi.fn();

        validateDocument(req, {} as Response, next as NextFunction);

        expect(next).toHaveBeenCalledOnce();
        expect(next).toHaveBeenCalledWith();
    });

    it("should reject a PDF with an invalid signature", () => {
        const buffer = Buffer.from("INVALID PDF DOCUMENT");

        const req = createRequest(PDF_MIME_TYPE, buffer);
        const next = vi.fn();

        validateDocument(req, {} as Response, next as NextFunction);

        expect(next).toHaveBeenCalledWith(
            expect.objectContaining({
                message: "Invalid PDF document.",
                statusCode: 400,
            })
        );
    });

    it("should accept a valid DOCX document", () => {
        const buffer = Buffer.from("504b0304", "hex");

        const req = createRequest(DOCX_MIME_TYPE, buffer);
        const next = vi.fn();

        validateDocument(req, {} as Response, next as NextFunction);

        expect(next).toHaveBeenCalledOnce();
        expect(next).toHaveBeenCalledWith();
    });

    it("should reject a DOCX with an invalid signature", () => {
        const buffer = Buffer.from("INVALID DOCX");

        const req = createRequest(DOCX_MIME_TYPE, buffer);
        const next = vi.fn();

        validateDocument(req, {} as Response, next as NextFunction);

        expect(next).toHaveBeenCalledWith(
            expect.objectContaining({
                message: "Invalid DOCX document.",
                statusCode: 400,
            })
        );
    });

    it("should reject unsupported document types", () => {
        const buffer = Buffer.from("some file content");

        const req = createRequest("text/plain", buffer);
        const next = vi.fn();

        validateDocument(req, {} as Response, next as NextFunction);

        expect(next).toHaveBeenCalledWith(
            expect.objectContaining({
                message: "Only PDF and DOCX documents are supported.",
                statusCode: 400,
            })
        );
    });

});
