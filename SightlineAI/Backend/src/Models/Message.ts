
import mongoose, { Schema, model } from "mongoose";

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

const attachmentSchema = new Schema<IMessageAttachment>(
    {
        fileId: {
            type: Schema.Types.ObjectId,
            required: true,
        },
        filename: {
            type: String,
            required: true,
        },
        mimeType: {
            type: String,
            required: true,
        },
        size: {
            type: Number,
            required: true,
        },
    },
    {
        _id: false,
    }
);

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
        attachment: {
            type: attachmentSchema,
            required: false,
        },
    },
    {
        timestamps: true,
    }
);

export const Message = model<IMessage>("Message", messageSchema);
