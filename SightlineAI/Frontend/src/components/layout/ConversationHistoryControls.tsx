
import { useState } from "react";
import { Trash2, Trash, Loader2 } from "lucide-react";

import {
    clearCurrentConversation,
    clearAllConversationHistory,
} from "../../services/conversation-maintenance.service";

interface ConversationHistoryControlsProps {
    activeConversationId: string | null;
    onCompleted: () => void;
}

function ConversationHistoryControls({
    activeConversationId,
    onCompleted,
}: ConversationHistoryControlsProps) {
    const [loading, setLoading] = useState<
        "current" | "all" | null
    >(null);

    async function handleClearCurrent() {
        if (!activeConversationId || loading) {
            return;
        }

        const confirmed = window.confirm(
            "Clear all messages from this conversation? The conversation and its title will be preserved. This action cannot be undone."
        );

        if (!confirmed) {
            return;
        }

        try {
            setLoading("current");

            await clearCurrentConversation(activeConversationId);

            window.alert("Current conversation cleared successfully.");

            onCompleted();
        } catch (error) {
            window.alert(
                error instanceof Error
                    ? error.message
                    : "Unable to clear the current conversation."
            );
        } finally {
            setLoading(null);
        }
    }

    async function handleClearAll() {
        if (loading) {
            return;
        }

        const confirmed = window.confirm(
            "Are you sure you want to permanently delete ALL your conversations, messages, images, and associated memories? This action cannot be undone."
        );

        if (!confirmed) {
            return;
        }

        try {
            setLoading("all");

            await clearAllConversationHistory();

            window.alert("All conversation history cleared successfully.");

            onCompleted();
        } catch (error) {
            window.alert(
                error instanceof Error
                    ? error.message
                    : "Unable to clear conversation history."
            );
        } finally {
            setLoading(null);
        }
    }

    return (
        <div className="flex shrink-0 items-center gap-1">
            <button
                type="button"
                onClick={() => void handleClearCurrent()}
                disabled={!activeConversationId || loading !== null}
                title="Clear current conversation"
                aria-label="Clear current conversation"
                className="flex h-7 w-7 items-center justify-center rounded-md text-zinc-500 transition hover:bg-amber-500/10 hover:text-amber-500 disabled:cursor-not-allowed disabled:opacity-30"
            >
                {loading === "current" ? (
                    <Loader2 size={13} className="animate-spin" />
                ) : (
                    <Trash2 size={13} />
                )}
            </button>

            <button
                type="button"
                onClick={() => void handleClearAll()}
                disabled={loading !== null}
                title="Clear all history"
                aria-label="Clear all history"
                className="flex h-7 w-7 items-center justify-center rounded-md text-zinc-500 transition hover:bg-red-500/10 hover:text-red-500 disabled:cursor-not-allowed disabled:opacity-30"
            >
                {loading === "all" ? (
                    <Loader2 size={13} className="animate-spin" />
                ) : (
                    <Trash size={13} />
                )}
            </button>
        </div>
    );
}

export default ConversationHistoryControls;
