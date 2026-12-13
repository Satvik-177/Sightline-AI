export declare function sendChatMessage(userId: string, conversationId: string, content: string, requestId: string): Promise<{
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
export declare function streamChatMessage(userId: string, conversationId: string, content: string): AsyncGenerator<string>;
//# sourceMappingURL=chat.service.d.ts.map