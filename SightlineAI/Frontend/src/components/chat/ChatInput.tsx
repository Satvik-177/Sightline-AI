
import { useEffect, useState } from "react";
import { ArrowUp, Plus, Square, X } from "lucide-react";

interface EditingMessage {
    _id: string;
    content: string;
}

interface ChatInputProps {
    onSend: (message: string) => Promise<void>;
    onStop: () => void;
    isLoading: boolean;
    editingMessage: EditingMessage | null;
    onCancelEdit: () => void;
}

function ChatInput({
    onSend,
    onStop,
    isLoading,
    editingMessage,
    onCancelEdit,
}: ChatInputProps) {
    const [message, setMessage] = useState("");
    const [isSubmitting, setIsSubmitting] = useState(false);

    const isGenerating = isLoading || isSubmitting;
    const isEditing = Boolean(editingMessage);

    useEffect(() => {
        setMessage(editingMessage?.content ?? "");
    }, [editingMessage?._id, editingMessage?.content]);

    async function handleSend() {
        const trimmedMessage = message.trim();

        if (!trimmedMessage || isGenerating) {
            return;
        }

        setMessage("");
        setIsSubmitting(true);

        try {
            await onSend(trimmedMessage);
        } catch (error) {
            setMessage(trimmedMessage);
            console.error("Message sending failed:", error);
        } finally {
            setIsSubmitting(false);
        }
    }

    return (
        <div className="w-full px-6 pb-7">
            <div className="mx-auto w-full max-w-3xl">

                <form
                    onSubmit={(event) => {
                        event.preventDefault();
                        void handleSend();
                    }}
                    className="rounded-2xl border border-white/10 bg-[#18181b] px-4 py-3 shadow-xl transition focus-within:border-violet-400/40"
                >
                    {isEditing && (
                        <div className="mb-3 flex items-center justify-between border-b border-white/[0.08] pb-2">
                            <div className="text-xs font-medium text-violet-400">
                                Editing message
                            </div>

                            <button
                                type="button"
                                onClick={() => {
                                    setMessage("");
                                    onCancelEdit();
                                }}
                                disabled={isGenerating}
                                className="flex items-center gap-1 rounded-md px-2 py-1 text-xs text-zinc-400 transition hover:bg-white/[0.06] hover:text-white disabled:opacity-40"
                            >
                                <X size={13} />
                                Cancel
                            </button>
                        </div>
                    )}

                    <textarea
                        value={message}
                        onChange={(event) => setMessage(event.target.value)}
                        onKeyDown={(event) => {
                            if (
                                event.key === "Enter" &&
                                !event.shiftKey
                            ) {
                                event.preventDefault();
                                void handleSend();
                            }
                        }}
                        placeholder="Message Sightline AI..."
                        rows={1}
                        disabled={isGenerating}
                        className="max-h-40 min-h-[28px] w-full resize-none bg-transparent py-1 text-sm leading-6 text-white outline-none placeholder:text-zinc-500 disabled:opacity-50"
                    />

                    <div className="mt-2 flex items-center justify-between">
                        <button
                            type="button"
                            disabled={isGenerating}
                            className="flex h-8 w-8 items-center justify-center rounded-full text-zinc-400 transition hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
                            title="Attach files"
                        >
                            <Plus size={19} />
                        </button>

                        {isGenerating ? (
                            <button
                                type="button"
                                onClick={onStop}
                                className="flex h-9 w-9 items-center justify-center rounded-full bg-red-600 text-white transition hover:bg-red-500"
                                title="Stop generating"
                                aria-label="Stop generating"
                            >
                                <Square size={15} fill="currentColor" />
                            </button>
                        ) : (
                            <button
                                type="submit"
                                disabled={!message.trim()}
                                className="flex h-9 w-9 items-center justify-center rounded-full bg-violet-600 text-white transition hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-40"
                                title={isEditing ? "Save and resend" : "Send message"}
                                aria-label={isEditing ? "Save and resend" : "Send message"}
                            >
                                <ArrowUp size={19} />
                            </button>
                        )}
                    </div>
                </form>

                <p className="mt-3 text-center text-[11px] text-zinc-600">
                    AI can make mistakes. Verify important information.
                </p>
            </div>
        </div>
    );
}

export default ChatInput;
