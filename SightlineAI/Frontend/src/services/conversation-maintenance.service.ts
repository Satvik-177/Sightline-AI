
import api from "./api";

async function sendMaintenanceRequest(
    endpoint: string
): Promise<void> {
    try {
        await api.delete(endpoint);
    } catch (error: any) {
        const message =
            error.response?.data?.message ||
            "Unable to complete the conversation cleanup.";

        throw new Error(message);
    }
}

export async function clearCurrentConversation(
    conversationId: string
): Promise<void> {
    if (!conversationId) {
        throw new Error("No conversation is currently selected.");
    }

    await sendMaintenanceRequest(
        `/conversations/${encodeURIComponent(conversationId)}/messages`
    );
}

export async function clearAllConversationHistory(): Promise<void> {
    await sendMaintenanceRequest("/conversations/history");
}
