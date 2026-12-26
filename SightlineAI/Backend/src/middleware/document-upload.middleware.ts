import multer from "multer";
import { AppError } from "../utils/AppError.js";

const ALLOWED_DOCUMENT_TYPES = [
    "application/pdf",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
];

export const documentUpload = multer({
    storage: multer.memoryStorage(),

    limits: {
        fileSize: 10 * 1024 * 1024,
        files: 1,
    },

    fileFilter: (_req, file, callback) => {
        if (!ALLOWED_DOCUMENT_TYPES.includes(file.mimetype)) {
            return callback(
                new AppError(
                    "Only PDF and DOCX documents are supported.",
                    400
                )
            );
        }

        callback(null, true);
    },
});