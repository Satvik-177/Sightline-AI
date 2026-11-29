import mongoose, { Schema, model } from "mongoose";

export interface IConversation {
    userId: mongoose.Types.ObjectId;
    title: string;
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
    },
    {
        timestamps: true,
    }
);

export const Conversation = model<IConversation>(
    "Conversation",
    conversationSchema
);