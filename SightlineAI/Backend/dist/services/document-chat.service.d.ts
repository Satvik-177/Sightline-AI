export declare function sendDocumentChatMessage(userId: string, conversationId: string, question: string, documentBuffer: Buffer, mimeType: string, requestId: string, originalFilename: string): Promise<{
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
//# sourceMappingURL=document-chat.service.d.ts.map