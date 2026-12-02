import { Conversation } from "../Models/Conversation.js";
import { Message } from "../Models/Message.js";
import { generateAiResponse } from "./ai.service.js";
import { saveUserMessage } from "./message.service.js";
import { HumanMessage, AIMessage } from "@langchain/core/messages";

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

    const conversationHistory = await Message.find({
        conversationId,
    }).sort({createdAt:1})

    const formattedHistory = conversationHistory.map((message)=>{

        if(message.role = "user"){
            return new HumanMessage(message.content)
        }

        return new AIMessage(message.content)
    })

    const aiResponse = await generateAiResponse(formattedHistory)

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