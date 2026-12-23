import type { Request, Response } from "express";
import { AppError } from "../utils/AppError.js";
import { sendMessageSchema } from "../validators/message.validator.js";

import { sendImageChatMessage } from "../services/image-chat.service.js";


export async function sendImageChatMessageController(
    req: Request,
    res: Response
): Promise<void> {

    // 1. Verify authenticated user
    const currentUser = req.user;

    if (!currentUser) {
        throw new AppError("Authentication required", 401);
    }


    // 2. Validate conversation ID
    const conversationId = req.params.conversationId;

    if (typeof conversationId !== "string") {
        throw new AppError("Invalid conversation ID", 400);
    }


    // 3. Validate user's question
    const parsedBody = sendMessageSchema.safeParse({
        content: req.body.question
    });

    if (!parsedBody.success) {
        throw new AppError("Invalid message data", 400);
    }


    // 4. Validate uploaded image
    if (!req.file) {
        throw new AppError("Image upload is required", 400);
    }


    // 5. Get request ID
    const requestId = String(req.id);


    // 6. Process image and generate chat response
    const result = await sendImageChatMessage(
        currentUser.id,
        conversationId,
        parsedBody.data.content,
        req.file.buffer,
        req.file.mimetype,
        requestId
    );


    // 7. Return response
    res.status(200).json(result);

}
