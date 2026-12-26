import express from "express";
import { protect } from "../middleware/auth.middleware.js";
import { clearConversationMessagesController, clearUserConversationHistoryController, } from "../controllers/conversation-maintenance.controller.js";
const routes = express.Router();
// Clear all conversation history.
// Keep this route before the dynamic conversation routes.
routes.delete("/history", protect, clearUserConversationHistoryController);
// Clear messages from one conversation.
routes.delete("/:conversationId/messages", protect, clearConversationMessagesController);
export default routes;
//# sourceMappingURL=conversation-maintenance.routes.js.map