
import {
    Download,
    Menu,
} from "lucide-react";

interface ChatHeaderProps {
    conversationTitle: string;
    onExport: () => void;
    canExport: boolean;
}

function ChatHeader({
    conversationTitle,
    onExport,
    canExport,
}: ChatHeaderProps) {
    function handleOpenSidebar() {
        window.dispatchEvent(
            new Event("sightline:open-sidebar")
        );
    }

    return (
        <header className="flex h-[72px] shrink-0 items-center justify-between border-b border-white/[0.07] px-3 sm:px-5 md:px-8">

            <div className="flex min-w-0 items-center gap-3">
                <button
                    type="button"
                    onClick={handleOpenSidebar}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-zinc-400 transition hover:bg-white/[0.06] hover:text-white md:hidden"
                    aria-label="Open sidebar"
                    title="Open sidebar"
                >
                    <Menu size={21} />
                </button>

                <div className="min-w-0">
                    <p className="truncate text-sm font-medium">
                        {conversationTitle}
                    </p>

                    <p className="hidden text-xs text-zinc-500 sm:block">
                        Your intelligent AI workspace
                    </p>
                </div>
            </div>

            <div className="flex shrink-0 items-center gap-2 sm:gap-3">
                <button
                    type="button"
                    onClick={onExport}
                    disabled={!canExport}
                    className="inline-flex items-center gap-2 rounded-lg border border-white/[0.08] px-2.5 py-2 text-xs text-zinc-300 transition-colors hover:bg-white/[0.06] hover:text-white disabled:cursor-not-allowed disabled:opacity-40 sm:px-3"
                    title="Export conversation as Markdown"
                    aria-label="Export conversation"
                >
                    <Download size={15} />
                    <span className="hidden sm:inline">
                        Export
                    </span>
                </button>

                <div className="flex items-center gap-2 rounded-full border border-emerald-500/20 bg-emerald-500/[0.07] px-2.5 py-1.5 sm:px-3">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />

                    <span className="text-[10px] text-emerald-400 sm:text-[11px]">
                        System online
                    </span>
                </div>
            </div>
        </header>
    );
}

export default ChatHeader;
