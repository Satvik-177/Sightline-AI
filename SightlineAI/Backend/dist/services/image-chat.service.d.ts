export declare function sendImageChatMessage(userId: string, conversationId: string, question: string, imageBuffer: Buffer, mimeType: string, requestId: string, originalFilename: string): Promise<{
    userMessage: import("mongoose").Document<unknown, {}, import("../Models/Message.js").IMessage, {}, import("mongoose").DefaultSchemaOptions> & import("../Models/Message.js").IMessage & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    };
    assistantMessage: import("mongoose").Document<unknown, {}, import("../Models/Message.js").IMessage, {}, import("mongoose").DefaultSchemaOptions> & import("../Models/Message.js").IMessage & {
        _id: import("mongoose").Types.ObjectId;
    } & {
        __v: number;
    } & {
        id: string;
    };
}>;
//# sourceMappingURL=image-chat.service.d.ts.map