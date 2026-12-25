
import express from "express";
import { protect } from "../middleware/auth.middleware.js";

import maintenanceRoutes from "./conversation-maintenance.routes.js";

import {
    createConversationController,
    getConversationMessageController,
    getUserConversationsController,
    renameConversationController,
    deleteConversationController,
    getUserMemoriesController,
    deleteUserMemoryController,
} from "../controllers/conversation.controller.js";

import {
    sendChatMessageController,
    streamChatMessageController,
    prepareMessageEditController,
    streamRegenerateChatMessageController,
} from "../controllers/chat.controller.js";

import { imageUpload } from "../middleware/image-upload.middleware.js";

import {
    sendImageChatMessageController,
    getMessageImageController,
} from "../controllers/image-chat.controller.js";

import { validateImage } from "../middleware/validate-image.middleware.js";

const routes = express.Router();

// IMPORTANT: Register maintenance routes before dynamic routes.
routes.use("/", maintenanceRoutes);

// Conversation routes.
routes.post("/", protect, createConversationController);

routes.get("/", protect, getUserConversationsController);

// Memory management routes.
routes.get(
    "/memories",
    protect,
    getUserMemoriesController
);

routes.delete(
    "/memories/:messageId",
    protect,
    deleteUserMemoryController
);

// Conversation message routes.
routes.get(
    "/:conversationId/messages",
    protect,
    getConversationMessageController
);

routes.delete(
    "/:conversationId/messages/:messageId",
    protect,
    prepareMessageEditController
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

// Regenerate the latest assistant response.
routes.post(
    "/:conversationId/messages/:messageId/regenerate/stream",
    protect,
    streamRegenerateChatMessageController
);

// Upload an image with a question.
routes.post(
    "/:conversationId/messages/image",
    protect,
    imageUpload.single("image"),
    validateImage,
    sendImageChatMessageController
);

// Retrieve an image attached to a message.
routes.get(
    "/:conversationId/messages/:messageId/image",
    protect,
    getMessageImageController
);

// Rename a conversation.
routes.patch(
    "/:conversationId",
    protect,
    renameConversationController
);

// Delete a conversation.
routes.delete(
    "/:conversationId",
    protect,
    deleteConversationController
);

export default routes;
