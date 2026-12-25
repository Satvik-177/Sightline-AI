
import mongoose, { Types } from "mongoose";
import { GridFSBucket, ObjectId } from "mongodb";
import { Readable } from "node:stream";
import { AppError } from "../utils/AppError.js";

let imageBucket: GridFSBucket | null = null;

function getImageBucket(): GridFSBucket {
    const database = mongoose.connection.db;

    if (!database) {
        throw new AppError(
            "Database connection is not ready",
            503
        );
    }

    if (!imageBucket) {
        imageBucket = new GridFSBucket(database, {
            bucketName: "messageImages",
        });
    }

    return imageBucket;
}

export async function storeMessageImage(
    imageBuffer: Buffer,
    filename: string,
    mimeType: string,
    userId: string,
    conversationId: string
) {
    const bucket = getImageBucket();

    const uploadStream = bucket.openUploadStream(filename, {
        metadata: {
            userId,
            conversationId,
            mimeType,
        },
    });

    await new Promise<void>((resolve, reject) => {
        uploadStream.once("finish", resolve);
        uploadStream.once("error", reject);

        Readable.from(imageBuffer).pipe(uploadStream);
    });

    return {
        fileId: uploadStream.id as Types.ObjectId,
        filename,
        mimeType,
        size: imageBuffer.length,
    };
}

export async function getMessageImageStream(
    fileId: Types.ObjectId
) {
    const bucket = getImageBucket();
    const objectId = new ObjectId(fileId.toString());

    const files = await bucket.find({
        _id: objectId,
    }).toArray();

    const file = files[0];

    if (!file) {
        throw new AppError("Image not found", 404);
    }

    return {
        stream: bucket.openDownloadStream(objectId),
        size: file.length,
    };
}

export async function deleteMessageImage(
    fileId: Types.ObjectId
): Promise<void> {
    const bucket = getImageBucket();
    const objectId = new ObjectId(fileId.toString());

    try {
        await bucket.delete(objectId);
    } catch {
        // Do not hide the original request error.
    }
}

export async function deleteMessageImageStrict(
    fileId: Types.ObjectId
): Promise<void> {
    const bucket = getImageBucket();
    const objectId = new ObjectId(fileId.toString());

    const files = await bucket.find({
        _id: objectId,
    }).limit(1).toArray();

    if (files.length === 0) {
        return;
    }

    await bucket.delete(objectId);
}
