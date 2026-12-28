
import { beforeEach, describe, expect, it, vi } from "vitest";
import mongoose, { Types } from "mongoose";
import { Writable, PassThrough } from "node:stream";

const {
    databaseMock,
    gridFSBucketMock,
    openUploadStreamMock,
    findMock,
    toArrayMock,
    limitMock,
    openDownloadStreamMock,
    deleteMock,
} = vi.hoisted(() => {
    const databaseMock = {};

    const openUploadStreamMock = vi.fn();
    const findMock = vi.fn();
    const toArrayMock = vi.fn();
    const limitMock = vi.fn();
    const openDownloadStreamMock = vi.fn();
    const deleteMock = vi.fn();

    const gridFSBucketMock = vi.fn();

    return {
        databaseMock,
        gridFSBucketMock,
        openUploadStreamMock,
        findMock,
        toArrayMock,
        limitMock,
        openDownloadStreamMock,
        deleteMock,
    };
});

vi.mock("mongoose", async (importOriginal) => {
    const actual = await importOriginal<typeof import("mongoose")>();

    return {
        ...actual,
        default: {
            ...actual.default,
            connection: {
                get db() {
                    return databaseMock;
                },
            },
        },
    };
});

vi.mock("mongodb", async (importOriginal) => {
    const actual = await importOriginal<typeof import("mongodb")>();

    return {
        ...actual,
        GridFSBucket: class {
            constructor(...args: any[]) {
                gridFSBucketMock(...args);
            }

            openUploadStream = openUploadStreamMock;
            find = findMock;
            openDownloadStream = openDownloadStreamMock;
            delete = deleteMock;
        },
        ObjectId: class {
            value: string;

            constructor(value: string) {
                this.value = value;
            }

            toString() {
                return this.value;
            }
        },
    };
});

import {
    storeMessageImage,
    getMessageImageStream,
    deleteMessageImage,
    deleteMessageImageStrict,
} from "../../src/services/message-image.service.js";

describe("Message Image Service", () => {
    const fileId = new Types.ObjectId();
    const filename = "test-image.png";
    const mimeType = "image/png";
    const userId = new Types.ObjectId().toString();
    const conversationId = new Types.ObjectId().toString();

    let uploadStreamMock: Writable & {
        id: Types.ObjectId;
    };

    beforeEach(() => {
        vi.clearAllMocks();

        uploadStreamMock = new Writable({
            write(_chunk, _encoding, callback) {
                callback();
            },
        }) as Writable & {
            id: Types.ObjectId;
        };

        uploadStreamMock.id = fileId;

        openUploadStreamMock.mockReturnValue(uploadStreamMock);

        findMock.mockReturnValue({
            toArray: toArrayMock,
            limit: limitMock,
        });

        limitMock.mockReturnValue({
            toArray: toArrayMock,
        });

        toArrayMock.mockResolvedValue([]);

        openDownloadStreamMock.mockReturnValue(new PassThrough());

        deleteMock.mockResolvedValue(undefined);
    });

    describe("storeMessageImage", () => {
        it("should store an image and return its metadata", async () => {
            const imageBuffer = Buffer.from("test-image-content");

            const result = await storeMessageImage(
                imageBuffer,
                filename,
                mimeType,
                userId,
                conversationId
            );

            expect(gridFSBucketMock).toHaveBeenCalledWith(
                databaseMock,
                {
                    bucketName: "messageImages",
                }
            );

            expect(openUploadStreamMock).toHaveBeenCalledWith(
                filename,
                {
                    metadata: {
                        userId,
                        conversationId,
                        mimeType,
                    },
                }
            );

            expect(result).toEqual({
                fileId,
                filename,
                mimeType,
                size: imageBuffer.length,
            });

            expect(uploadStreamMock.writableEnded).toBe(true);
        });

        it("should reject when the upload stream emits an error", async () => {
            const imageBuffer = Buffer.from("test-image-content");

            const errorUploadStream = new Writable({
                write(_chunk, _encoding, callback) {
                    callback(new Error("Upload failed"));
                },
            }) as Writable & {
                id: Types.ObjectId;
            };

            errorUploadStream.id = fileId;

            openUploadStreamMock.mockReturnValue(errorUploadStream);

            await expect(
                storeMessageImage(
                    imageBuffer,
                    filename,
                    mimeType,
                    userId,
                    conversationId
                )
            ).rejects.toThrow("Upload failed");
        });
    });

    describe("getMessageImageStream", () => {
        it("should return the image download stream and file size", async () => {
            const imageSize = 1024;
            const downloadStream = new PassThrough();

            toArrayMock.mockResolvedValue([
                {
                    _id: fileId,
                    length: imageSize,
                },
            ]);

            openDownloadStreamMock.mockReturnValue(downloadStream);

            const result = await getMessageImageStream(fileId);

            expect(findMock).toHaveBeenCalledWith({
                _id: expect.any(Object),
            });

            expect(openDownloadStreamMock).toHaveBeenCalledWith(
                expect.any(Object)
            );

            expect(result).toEqual({
                stream: downloadStream,
                size: imageSize,
            });
        });

        it("should throw 404 when the image does not exist", async () => {
            toArrayMock.mockResolvedValue([]);

            await expect(
                getMessageImageStream(fileId)
            ).rejects.toMatchObject({
                message: "Image not found",
                statusCode: 404,
            });

            expect(openDownloadStreamMock).not.toHaveBeenCalled();
        });

        it("should propagate an error when GridFS lookup fails", async () => {
            toArrayMock.mockRejectedValue(
                new Error("GridFS lookup failed")
            );

            await expect(
                getMessageImageStream(fileId)
            ).rejects.toThrow("GridFS lookup failed");
        });
    });

    describe("deleteMessageImage", () => {
        it("should delete the requested image", async () => {
            await deleteMessageImage(fileId);

            expect(deleteMock).toHaveBeenCalledWith(
                expect.any(Object)
            );
        });

        it("should suppress errors when image deletion fails", async () => {
            deleteMock.mockRejectedValue(
                new Error("GridFS deletion failed")
            );

            await expect(
                deleteMessageImage(fileId)
            ).resolves.toBeUndefined();
        });
    });

    describe("deleteMessageImageStrict", () => {
        it("should delete the image when it exists", async () => {
            toArrayMock.mockResolvedValue([
                {
                    _id: fileId,
                    length: 1024,
                },
            ]);

            await deleteMessageImageStrict(fileId);

            expect(limitMock).toHaveBeenCalledWith(1);
            expect(deleteMock).toHaveBeenCalledWith(
                expect.any(Object)
            );
        });

        it("should not attempt deletion when the image does not exist", async () => {
            toArrayMock.mockResolvedValue([]);

            await deleteMessageImageStrict(fileId);

            expect(deleteMock).not.toHaveBeenCalled();
        });

        it("should propagate errors when strict image deletion fails", async () => {
            toArrayMock.mockResolvedValue([
                {
                    _id: fileId,
                    length: 1024,
                },
            ]);

            deleteMock.mockRejectedValue(
                new Error("Strict deletion failed")
            );

            await expect(
                deleteMessageImageStrict(fileId)
            ).rejects.toThrow("Strict deletion failed");
        });

        it("should propagate errors when checking image existence fails", async () => {
            toArrayMock.mockRejectedValue(
                new Error("GridFS existence check failed")
            );

            await expect(
                deleteMessageImageStrict(fileId)
            ).rejects.toThrow("GridFS existence check failed");

            expect(deleteMock).not.toHaveBeenCalled();
        });
    });
});
