
import { ArrowUp, Plus } from "lucide-react";

function ChatInput() {
    return (
        <div className="w-full px-6 pb-7">
            <div className="mx-auto w-full max-w-3xl">
                <div className="rounded-2xl border border-white/10 bg-[#18181b] px-4 py-3 shadow-xl transition focus-within:border-violet-400/40">

                    <textarea
                        placeholder="Message Sightline AI..."
                        rows={1}
                        className="max-h-40 min-h-[28px] w-full resize-none bg-transparent py-1 text-sm leading-6 text-white outline-none placeholder:text-zinc-500"
                    />

                    <div className="mt-2 flex items-center justify-between">
                        <button
                            className="flex h-8 w-8 items-center justify-center rounded-full text-zinc-400 transition hover:bg-white/10 hover:text-white"
                            title="Attach files"
                        >
                            <Plus size={19} />
                        </button>

                        <button
                            disabled
                            className="flex h-9 w-9 items-center justify-center rounded-full bg-violet-600 text-white opacity-80"
                            title="Send message"
                        >
                            <ArrowUp size={19} />
                        </button>
                    </div>
                </div>

                <p className="mt-3 text-center text-[11px] text-zinc-600">
                    AI can make mistakes. Verify important information.
                </p>
            </div>
        </div>
    );
}

export default ChatInput;
