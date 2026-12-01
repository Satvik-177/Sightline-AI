import type { Request, Response } from "express";
import { createConversation, getConversationMessages, getUserConversations } from "../services/conversation.service.js";
import { AppError } from "../utils/AppError.js";
import { sendMessageSchema } from "../validators/message.validator.js";
import { saveUserMessage } from "../services/message.service.js";

export async function createConversationController(

    req:Request,
    res:Response
):Promise<void>{

    if(!req.user){
        throw new AppError("Authentication required",401)
    }

    const conversation = await createConversation(req.user.id)

    res.status(201).json({
        success:true,
        data:conversation,
    });
}

export async function getUserConversationsController(

    req:Request,
    res:Response
):Promise<void>{

    if(!req.user){
        throw new AppError("Authentication required",401)
    }

        const conversations = await getUserConversations(req.user.id)

        res.status(200).json({
            success:true,
            results:conversations.length,
            data:conversations,
        })
}

export async function getConversationMessageController(

    req:Request,
    res:Response
):Promise<void>{

    if(!req.user){
        throw new AppError("Authentication required",401)
    }

    const conversationId = req.params.conversationId

    if(!conversationId || typeof conversationId !== "string"){
        throw new AppError("Invalid conversationId",400)
    }

    const messages = await getConversationMessages(req.user.id,conversationId)

    res.status(200).json({

        success:true,
        results:messages.length,
        data:messages
    })
}

