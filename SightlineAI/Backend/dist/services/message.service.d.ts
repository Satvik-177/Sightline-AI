import { Types } from "mongoose";
export declare function saveUserMessage(userId: string, conversationId: string, content: string): Promise<import("mongoose").Document<unknown, {}, import("../Models/Message.js").IMessage, {}, import("mongoose").DefaultSchemaOptions> & import("../Models/Message.js").IMessage & {
    _id: Types.ObjectId;
} & {
    __v: number;
} & {
    id: string;
}>;
export declare function prepareMessageEdit(userId: string, conversationId: string, messageId: string): Promise<{
    success: boolean;
    message: string;
}>;
//# sourceMappingURL=message.service.d.ts.map