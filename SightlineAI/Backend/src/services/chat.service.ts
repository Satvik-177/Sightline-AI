import { Conversation } from "../Models/Conversation.js";
import { Message } from "../Models/Message.js";
import { generateAiResponse } from "./ai.service.js";
import { saveUserMessage } from "./message.service.js";

export async function sendChatMessage(
    userId:string,
    conversationId:string,
    content:string
){

    const userMessage = await saveUserMessage(
        userId,
        conversationId,
        content
    )

    const aiResponse = await generateAiResponse(content)

    const assistantMessage = await Message.create({

        conversationId,
        role:"assistant",
        content:aiResponse
    })

    await Conversation.updateOne(
        { _id: conversationId },
        { $set: { updatedAt: new Date() } }
    );

    return {
        userMessage,
        assistantMessage
    };
}