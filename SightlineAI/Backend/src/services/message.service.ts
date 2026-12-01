import { Conversation } from "../Models/Conversation.js";
import { Message } from "../Models/Message.js";
import { AppError } from "../utils/AppError.js";

export async function saveUserMessage(
    
    userId:string,
    conversationId:string,
    content:string
){

    const conversation = await Conversation.findOne({
        
        _id:conversationId,
        userId,
    })

    if(!conversation){
        throw new AppError("Conversation not found",404)
    }

    const message = await Message.create({

        conversationId,
        role:"user",
        content
    })

     await Conversation.updateOne(
        { _id: conversationId },
        { $set: { updatedAt: new Date() } }
    );

    return message
}