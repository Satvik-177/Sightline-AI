
import mongoose, { Schema, model } from "mongoose";

export interface IConversation {
    userId: mongoose.Types.ObjectId;
    title: string;
    summary: string;
    summaryThroughMessageId: mongoose.Types.ObjectId | null;
}

const conversationSchema = new Schema<IConversation>(
    {
        userId: {
            type: Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },
        title: {
            type: String,
            default: "New Conversation",
            trim: true,
        },
        summary: {
            type: String,
            default: "",
            trim: true,
        },
        summaryThroughMessageId: {
            type: Schema.Types.ObjectId,
            default: null,
        },
    },
    {
        timestamps: true,
    }
);

export const Conversation = model<IConversation>(
    "Conversation",
    conversationSchema
);
