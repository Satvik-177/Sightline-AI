import mongoose from "mongoose";
export interface IConversation {
    userId: mongoose.Types.ObjectId;
    title: string;
    summary: string;
    summaryThroughMessageId: mongoose.Types.ObjectId | null;
}
export declare const Conversation: mongoose.Model<IConversation, {}, {}, {}, mongoose.Document<unknown, {}, IConversation, {}, mongoose.DefaultSchemaOptions> & IConversation & {
    _id: mongoose.Types.ObjectId;
} & {
    __v: number;
} & {
    id: string;
}, any, IConversation & {
    _id: mongoose.Types.ObjectId;
} & {
    __v: number;
}>;
//# sourceMappingURL=Conversation.d.ts.map