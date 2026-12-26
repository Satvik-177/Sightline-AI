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

import { documentUpload } from "../middleware/document-upload.middleware.js";

import { validateDocument } from "../middleware/validate-document.middleware.js";

import {
    sendDocumentChatMessageController,
    getMessageDocumentController,
} from "../controllers/document-chat.controller.js";

const routes = express.Router();

// IMPORTANT: Register maintenance routes before dynamic routes.
routes.use("/", maintenanceRoutes);

// Conversation routes.
routes.post("/", protect, createConversationController);

routes.get("/", protect, getUserConversationsController);

// Memory management routes.
routes.get("/memories", protect, getUserMemoriesController);
routes.delete("/memories/:messageId", protect, deleteUserMemoryController);

// Conversation message routes.
routes.get("/:conversationId/messages", protect, getConversationMessageController);

routes.delete("/:conversationId/messages/:messageId", protect, prepareMessageEditController);

routes.post("/:conversationId/messages", protect, sendChatMessageController);

routes.post("/:conversationId/messages/stream", protect, streamChatMessageController);

// Regenerate latest assistant response.
routes.post(
    "/:conversationId/messages/:messageId/regenerate/stream",
    protect,
    streamRegenerateChatMessageController
);

// Upload image.
routes.post(
    "/:conversationId/messages/image",
    protect,
    imageUpload.single("image"),
    validateImage,
    sendImageChatMessageController
);

// Retrieve image.
routes.get(
    "/:conversationId/messages/:messageId/image",
    protect,
    getMessageImageController
);

// Upload PDF or DOCX document.
routes.post(
    "/:conversationId/messages/document",
    protect,
    documentUpload.single("document"),
    validateDocument,
    sendDocumentChatMessageController
);

// Download an uploaded document.
routes.get(
    "/:conversationId/messages/:messageId/document",
    protect,
    getMessageDocumentController
);

// Rename and delete.
routes.patch("/:conversationId", protect, renameConversationController);

routes.delete("/:conversationId", protect, deleteConversationController);

export default routes;