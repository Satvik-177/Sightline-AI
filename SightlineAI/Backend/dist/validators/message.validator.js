import { z } from "zod";
export const sendMessageSchema = z.object({
    content: z.string().trim().min(1, "Message cannot be empty").max(10000),
});
//# sourceMappingURL=message.validator.js.map