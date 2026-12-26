import type { Request, Response, NextFunction } from "express";
import { AppError } from "../utils/AppError.js";

const PDF_MIME_TYPE = "application/pdf";

const DOCX_MIME_TYPE =
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

export function validateDocument(
    req: Request,
    _res: Response,
    next: NextFunction
): void {
    const file = req.file;

    if (!file) {
        return next(
            new AppError("Document upload is required.", 400)
        );
    }

    if (file.mimetype === PDF_MIME_TYPE) {
        const pdfSignature = file.buffer
            .subarray(0, 5)
            .toString("ascii");

        if (pdfSignature !== "%PDF-") {
            return next(
                new AppError("Invalid PDF document.", 400)
            );
        }

        return next();
    }

    if (file.mimetype === DOCX_MIME_TYPE) {
        const zipSignature = file.buffer
            .subarray(0, 4)
            .toString("hex");

        if (zipSignature !== "504b0304") {
            return next(
                new AppError("Invalid DOCX document.", 400)
            );
        }

        return next();
    }

    return next(
        new AppError(
            "Only PDF and DOCX documents are supported.",
            400
        )
    );
}