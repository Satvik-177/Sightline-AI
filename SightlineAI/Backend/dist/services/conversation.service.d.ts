export declare function createConversation(userId: string): Promise<import("mongoose").Document<unknown, {}, import("../Models/Conversation.js").IConversation, {}, import("mongoose").DefaultSchemaOptions> & import("../Models/Conversation.js").IConversation & {
    _id: import("mongoose").Types.ObjectId;
} & {
    __v: number;
} & {
    id: string;
}>;
export declare function getUserConversations(userId: string): Promise<any>;
export declare function getConversationMessages(userId: string, conversationId: string): Promise<any>;
export declare function renameConversation(userId: string, conversationId: string, title: string): Promise<import("mongoose").Document<unknown, {}, import("../Models/Conversation.js").IConversation, {}, import("mongoose").DefaultSchemaOptions> & import("../Models/Conversation.js").IConversation & {
    _id: import("mongoose").Types.ObjectId;
} & {
    __v: number;
} & {
    id: string;
}>;
export declare function deleteConversation(userId: string, conversationId: string): Promise<void>;
//# sourceMappingURL=conversation.service.d.ts.map