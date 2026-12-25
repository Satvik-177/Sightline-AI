import mongoose from "mongoose";
type MessageRole = "user" | "assistant";
export interface IMessageAttachment {
    fileId: mongoose.Types.ObjectId;
    filename: string;
    mimeType: string;
    size: number;
}
export interface IMessage {
    conversationId: mongoose.Types.ObjectId;
    role: MessageRole;
    content: string;
    attachment?: IMessageAttachment;
    createdAt: Date;
    updatedAt: Date;
}
export declare const Message: mongoose.Model<IMessage, {}, {}, {}, mongoose.Document<unknown, {}, IMessage, {}, mongoose.DefaultSchemaOptions> & IMessage & {
    _id: mongoose.Types.ObjectId;
} & {
    __v: number;
} & {
    id: string;
}, any, IMessage & {
    _id: mongoose.Types.ObjectId;
} & {
    __v: number;
}>;
export {};
//# sourceMappingURL=Message.d.ts.map