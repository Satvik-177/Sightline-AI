import express from "express";
import { protect } from "../middleware/auth.middleware.js";
import { createConversationController, getConversationMessageController, getUserConversationsController } from "../controllers/conversation.controller.js";
import { sendChatMessageController } from "../controllers/chat.controller.js";
const routes = express.Router();
routes.post("/", protect, createConversationController);
routes.get("/", protect, getUserConversationsController);
routes.get("/:conversationId/messages", protect, getConversationMessageController);
routes.post("/:conversationId/messages", protect, sendChatMessageController);
export default routes;
//# sourceMappingURL=conversation.routes.js.map