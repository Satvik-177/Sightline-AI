import express from "express";
import { protect } from "../middleware/auth.middleware.js";

import {
    createConversationController,
    getConversationMessageController,
    getUserConversationsController,
    renameConversationController,
    deleteConversationController,
} from "../controllers/conversation.controller.js";

import {
    sendChatMessageController,
    streamChatMessageController,
} from "../controllers/chat.controller.js";

import { imageUpload } from "../middleware/image-upload.middleware.js";
import { sendImageChatMessageController } from "../controllers/image-chat.controller.js";
import { validateImage } from "../middleware/validate-image.middleware.js";

const routes = express.Router();

routes.post("/", protect, createConversationController);
routes.get("/", protect, getUserConversationsController);

routes.get(
    "/:conversationId/messages",
    protect,
    getConversationMessageController
);

routes.post(
    "/:conversationId/messages",
    protect,
    sendChatMessageController
);

routes.post(
    "/:conversationId/messages/stream",
    protect,
    streamChatMessageController
);

routes.post(
    "/:conversationId/messages/image",
    protect,
    imageUpload.single("image"),
    validateImage,
    sendImageChatMessageController
);

// Rename and delete conversation.
routes.patch(
    "/:conversationId",
    protect,
    renameConversationController
);

routes.delete(
    "/:conversationId",
    protect,
    deleteConversationController
);

export default routes;