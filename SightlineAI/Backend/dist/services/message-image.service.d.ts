import mongoose, { Types } from "mongoose";
export declare function storeMessageImage(imageBuffer: Buffer, filename: string, mimeType: string, userId: string, conversationId: string): Promise<{
    fileId: Types.ObjectId;
    filename: string;
    mimeType: string;
    size: number;
}>;
export declare function getMessageImageStream(fileId: Types.ObjectId): Promise<{
    stream: mongoose.mongo.GridFSBucketReadStream;
    size: number;
}>;
export declare function deleteMessageImage(fileId: Types.ObjectId): Promise<void>;
export declare function deleteMessageImageStrict(fileId: Types.ObjectId): Promise<void>;
//# sourceMappingURL=message-image.service.d.ts.map