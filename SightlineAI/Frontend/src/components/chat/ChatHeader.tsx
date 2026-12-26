
import { useEffect, useRef, useState } from "react";
import {
    ChevronDown,
    Download,
    FileJson,
    FileText,
    Menu,
} from "lucide-react";

interface ChatHeaderProps {
    conversationTitle: string;
    onExportMarkdown: () => void;
    onExportJson: () => void;
    canExport: boolean;
}

function ChatHeader({
    conversationTitle,
    onExportMarkdown,
    onExportJson,
    canExport,
}: ChatHeaderProps) {
    const [exportMenuOpen, setExportMenuOpen] = useState(false);

    const exportMenuRef = useRef<HTMLDivElement>(null);

    function handleOpenSidebar() {
        window.dispatchEvent(
            new Event("sightline:open-sidebar")
        );
    }

    function handleExportMarkdown() {
        onExportMarkdown();
        setExportMenuOpen(false);
    }

    function handleExportJson() {
        onExportJson();
        setExportMenuOpen(false);
    }

    useEffect(() => {
        function handleOutsideClick(event: MouseEvent): void {
            if (
                exportMenuRef.current &&
                !exportMenuRef.current.contains(event.target as Node)
            ) {
                setExportMenuOpen(false);
            }
        }

        function handleEscape(event: KeyboardEvent): void {
            if (event.key === "Escape") {
                setExportMenuOpen(false);
            }
        }

        document.addEventListener("mousedown", handleOutsideClick);
        window.addEventListener("keydown", handleEscape);

        return () => {
            document.removeEventListener("mousedown", handleOutsideClick);
            window.removeEventListener("keydown", handleEscape);
        };
    }, []);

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
                <div
                    ref={exportMenuRef}
                    className="relative"
                >
                    <button
                        type="button"
                        onClick={() =>
                            setExportMenuOpen((previous) => !previous)
                        }
                        disabled={!canExport}
                        className="inline-flex items-center gap-2 rounded-lg border border-white/[0.08] px-2.5 py-2 text-xs text-zinc-300 transition-colors hover:bg-white/[0.06] hover:text-white disabled:cursor-not-allowed disabled:opacity-40 sm:px-3"
                        title="Export conversation"
                        aria-label="Export conversation"
                        aria-haspopup="true"
                        aria-expanded={exportMenuOpen}
                    >
                        <Download size={15} />

                        <span className="hidden sm:inline">
                            Export
                        </span>

                        <ChevronDown
                            size={13}
                            className={`transition-transform ${
                                exportMenuOpen ? "rotate-180" : ""
                            }`}
                        />
                    </button>

                    {exportMenuOpen && canExport && (
                        <div className="absolute right-0 top-full z-50 mt-2 w-56 overflow-hidden rounded-xl border border-white/[0.09] bg-[#18181b] p-1.5 shadow-xl shadow-black/30">

                            <button
                                type="button"
                                onClick={handleExportMarkdown}
                                className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors hover:bg-white/[0.06]"
                            >
                                <FileText
                                    size={17}
                                    className="shrink-0 text-violet-400"
                                />

                                <div>
                                    <p className="text-sm font-medium text-zinc-200">
                                        Markdown
                                    </p>

                                    <p className="text-[11px] text-zinc-500">
                                        Readable .md document
                                    </p>
                                </div>
                            </button>

                            <button
                                type="button"
                                onClick={handleExportJson}
                                className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors hover:bg-white/[0.06]"
                            >
                                <FileJson
                                    size={17}
                                    className="shrink-0 text-emerald-400"
                                />

                                <div>
                                    <p className="text-sm font-medium text-zinc-200">
                                        JSON
                                    </p>

                                    <p className="text-[11px] text-zinc-500">
                                        Structured .json backup
                                    </p>
                                </div>
                            </button>
                        </div>
                    )}
                </div>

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
