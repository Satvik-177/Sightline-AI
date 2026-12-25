import mongoose, { Schema, model } from "mongoose";
const attachmentSchema = new Schema({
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
}, {
    _id: false,
});
const messageSchema = new Schema({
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
}, {
    timestamps: true,
});
export const Message = model("Message", messageSchema);
//# sourceMappingURL=Message.js.map