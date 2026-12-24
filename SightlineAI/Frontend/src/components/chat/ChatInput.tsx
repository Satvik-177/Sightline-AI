
import { useState } from "react";
import { ArrowUp, Plus } from "lucide-react";

interface ChatInputProps {
    onSend: (message: string) => Promise<void>;
    isLoading: boolean;
}

function ChatInput({
    onSend,
    isLoading,
}: ChatInputProps) {
    const [message, setMessage] = useState("");

    async function handleSend() {
        const trimmedMessage = message.trim();

        if (!trimmedMessage || isLoading) {
            return;
        }

        setMessage("");

        try {
            await onSend(trimmedMessage);
        } catch (error) {
            setMessage(trimmedMessage);
            console.error("Message sending failed:", error);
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
                    <textarea
                        value={message}
                        onChange={(event) =>
                            setMessage(event.target.value)
                        }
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
                        disabled={isLoading}
                        className="max-h-40 min-h-[28px] w-full resize-none bg-transparent py-1 text-sm leading-6 text-white outline-none placeholder:text-zinc-500 disabled:opacity-50"
                    />

                    <div className="mt-2 flex items-center justify-between">
                        <button
                            type="button"
                            className="flex h-8 w-8 items-center justify-center rounded-full text-zinc-400 transition hover:bg-white/10 hover:text-white"
                            title="Attach files"
                        >
                            <Plus size={19} />
                        </button>

                        <button
                            type="submit"
                            disabled={!message.trim() || isLoading}
                            className="flex h-9 w-9 items-center justify-center rounded-full bg-violet-600 text-white transition hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-40"
                            title="Send message"
                        >
                            <ArrowUp size={19} />
                        </button>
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
