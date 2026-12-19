import express from "express"
import { protect } from "../middleware/auth.middleware.js"
import { createConversationController, getConversationMessageController, getUserConversationsController } from "../controllers/conversation.controller.js"
import { sendChatMessageController, streamChatMessageController } from "../controllers/chat.controller.js"

const routes = express.Router()

routes.post("/",protect,createConversationController)
routes.get("/",protect,getUserConversationsController)
routes.get("/:conversationId/messages",protect,getConversationMessageController)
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

export default routes