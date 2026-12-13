import mongoose, { Schema, model } from "mongoose";
const conversationSchema = new Schema({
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
}, {
    timestamps: true,
});
export const Conversation = model("Conversation", conversationSchema);
//# sourceMappingURL=Conversation.js.map