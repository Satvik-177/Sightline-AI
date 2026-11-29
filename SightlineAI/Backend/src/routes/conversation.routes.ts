import express from "express"
import { protect } from "../middleware/auth.middleware.js"
import { createConversationController, getConversationMessageController, getUserConversationsController } from "../controllers/conversation.controller.js"

const routes = express.Router()

routes.post("/",protect,createConversationController)
routes.get("/",protect,getUserConversationsController)
routes.get("/:conversationId/messages",protect,getConversationMessageController)

export default routes