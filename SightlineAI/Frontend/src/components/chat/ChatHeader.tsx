
import {
    Menu,
} from "lucide-react";

function ChatHeader() {
    return (
        <header className="flex h-[72px] shrink-0 items-center justify-between border-b border-white/[0.07] px-5 md:px-8">

            <div className="flex items-center gap-3">
                <button className="text-zinc-400 md:hidden">
                    <Menu size={21} />
                </button>

                <div>
                    <p className="text-sm font-medium">
                        New conversation
                    </p>

                    <p className="text-xs text-zinc-500">
                        Your intelligent AI workspace
                    </p>
                </div>
            </div>

            <div className="flex items-center gap-2 rounded-full border border-emerald-500/20 bg-emerald-500/[0.07] px-3 py-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />

                <span className="text-[11px] text-emerald-400">
                    System online
                </span>
            </div>
        </header>
    );
}

export default ChatHeader;
