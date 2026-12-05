import mongoose, { Schema, model } from "mongoose";

type MessageRole = "user" | "assistant";

export interface IMessage {
    conversationId: mongoose.Types.ObjectId;
    role: MessageRole;
    content: string;
    createdAt: Date;
    updatedAt: Date;
}

const messageSchema = new Schema<IMessage>(
    {
        conversationId: {
            type: Schema.Types.ObjectId,
            ref: "Conversation",
            required: true,
        },
        role: {
            type: String,
            enum: ["user", "assistant"],
            required: true,
        },
        content: {
            type: String,
            required: true,
            trim: true,
        },
    },
    {
        timestamps: true,
    }
);

export const Message = model<IMessage>("Message", messageSchema);