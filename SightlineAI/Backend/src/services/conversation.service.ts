import { Conversation } from "../Models/Conversation.js";
import { Message } from "../Models/Message.js";
import { AppError } from "../utils/AppError.js";

export async function createConversation(userId:string){

    const conversation = await Conversation.create({

        userId,
        title:"New Conversation"
    })

    return conversation
}

export async function getUserConversations(userId:string){

    const conversations = await Conversation.find({userId})
         .sort({updatedAt:-1})

    return conversations
}

export async function getConversationMessages(
    userId: string,
    conversationId: string
) {
    const conversation = await Conversation.findOne({
        _id: conversationId,
        userId,
    });

    if (!conversation) {
        throw new AppError("Conversation not found", 404);
    }

    const messages = await Message.find({
        conversationId,
    }).sort({ createdAt: 1 });

    return messages;
}