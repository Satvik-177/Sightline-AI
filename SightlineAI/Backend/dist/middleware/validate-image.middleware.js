import { AppError } from "../utils/AppError.js";
const IMAGE_SIGNATURES = {
    "image/jpeg": (buffer) => buffer.length >= 3 &&
        buffer[0] === 0xff &&
        buffer[1] === 0xd8 &&
        buffer[2] === 0xff,
    "image/png": (buffer) => buffer.length >= 8 &&
        buffer.subarray(0, 8).equals(Buffer.from([
            0x89, 0x50, 0x4e, 0x47,
            0x0d, 0x0a, 0x1a, 0x0a
        ])),
    "image/webp": (buffer) => buffer.length >= 12 &&
        buffer.toString("ascii", 0, 4) === "RIFF" &&
        buffer.toString("ascii", 8, 12) === "WEBP"
};
export const validateImage = (req, _res, next) => {
    const file = req.file;
    console.log("IMAGE UPLOAD DEBUG:", {
        fileExists: Boolean(file),
        originalname: file?.originalname,
        mimetype: file?.mimetype,
        size: file?.size,
        signature: file
            ? file.buffer.subarray(0, 16).toString("hex")
            : null
    });
    if (!file) {
        return next(new AppError("Image upload is required", 400));
    }
    const signatureValidator = IMAGE_SIGNATURES[file.mimetype];
    if (!signatureValidator ||
        !signatureValidator(file.buffer)) {
        return next(new AppError("Invalid image file. Only valid JPEG, PNG and WebP images are allowed.", 400));
    }
    next();
};
//# sourceMappingURL=validate-image.middleware.js.map