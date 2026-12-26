
import { useEffect, useMemo, useState } from "react";
import {
    BookOpen,
    Bot,
    ChevronDown,
    CircleHelp,
    FileText,
    Image,
    Keyboard,
    Search,
    X,
    Zap,
} from "lucide-react";

import { useTheme } from "../../context/ThemeContext";

interface HelpModalProps {
    onClose: () => void;
}

type HelpSection = {
    id: string;
    title: string;
    icon: typeof BookOpen;
    description: string;
    items: {
        question: string;
        answer: string;
    }[];
};

const helpSections: HelpSection[] = [
    {
        id: "getting-started",
        title: "Getting Started",
        icon: BookOpen,
        description: "Learn the basics of using Sightline AI.",
        items: [
            {
                question: "How do I start a new conversation?",
                answer: "Click the New Chat button in the sidebar. A new conversation will be created where you can start asking questions.",
            },
            {
                question: "How do I access previous conversations?",
                answer: "Your recent conversations appear in the sidebar, grouped by date. Select any conversation to open it. You can also use the search box to find a conversation by its title.",
            },
            {
                question: "Can I rename or delete a conversation?",
                answer: "Click the three-dot menu next to a conversation. You can choose Rename to change its title or Delete to remove it.",
            },
        ],
    },
    {
        id: "chat",
        title: "Chat Features",
        icon: Bot,
        description: "Understand the AI chat capabilities.",
        items: [
            {
                question: "Can I stop an AI response?",
                answer: "Yes. While the AI is generating a response, use the Stop control in the chat input area to stop generation.",
            },
            {
                question: "Can I regenerate an answer?",
                answer: "Use the regenerate option on an assistant response to request another answer.",
            },
            {
                question: "Can I edit a previously sent message?",
                answer: "Use the edit option on your message to modify its content and send it again.",
            },
            {
                question: "Does Sightline AI remember previous conversations?",
                answer: "Sightline AI can retrieve relevant information from stored conversation memories to provide more context-aware responses. You can manage memory-related settings from Settings.",
            },
        ],
    },
    {
        id: "attachments",
        title: "Files & Images",
        icon: FileText,
        description: "Learn how to work with documents and images.",
        items: [
            {
                question: "Can I upload PDF and DOCX documents?",
                answer: "Yes. You can attach PDF or DOCX documents to a conversation. Sightline AI extracts their text and uses the relevant document content as context when answering your questions.",
            },
            {
                question: "Can I ask questions about an image?",
                answer: "Yes. Upload an image in the chat input and ask a question about its contents. Sightline AI will analyze the image and use it to answer.",
            },
            {
                question: "Can I download an uploaded document?",
                answer: "Uploaded document attachments can be downloaded from their attachment card in the conversation.",
            },
        ],
    },
    {
        id: "export",
        title: "Export & History",
        icon: Zap,
        description: "Manage and export your conversations.",
        items: [
            {
                question: "How do I export a conversation?",
                answer: "Open the conversation and use the Export option in the chat header. You can export the conversation as Markdown (.md) or JSON (.json).",
            },
            {
                question: "What is included in a JSON export?",
                answer: "The JSON export contains conversation details and message data, including message roles, content, timestamps and available attachment metadata.",
            },
            {
                question: "Can I clear conversation history?",
                answer: "Yes. Use the conversation history controls in the sidebar to clear the current conversation or clear all conversation history. Review the confirmation before proceeding.",
            },
        ],
    },
    {
        id: "shortcuts",
        title: "Keyboard Shortcuts",
        icon: Keyboard,
        description: "Navigate Sightline AI faster.",
        items: [
            {
                question: "Create a new conversation",
                answer: "Press Ctrl + Shift + O on Windows/Linux or Cmd + Shift + O on macOS.",
            },
            {
                question: "Focus conversation search",
                answer: "Press Ctrl + K on Windows/Linux or Cmd + K on macOS to focus the conversation search field.",
            },
        ],
    },
    {
        id: "faq",
        title: "Troubleshooting",
        icon: CircleHelp,
        description: "Solutions to common problems.",
        items: [
            {
                question: "My conversations are not loading. What should I do?",
                answer: "Check your internet connection and try the Retry option in the conversation history area. If the issue continues, refresh the application.",
            },
            {
                question: "A response stopped unexpectedly. What can I do?",
                answer: "Try sending your message again. If a response was interrupted, you can also use the regenerate option where available.",
            },
            {
                question: "My uploaded file is not being processed.",
                answer: "Make sure you are uploading a supported PDF or DOCX document, and try uploading it again. If the issue persists, refresh the conversation and retry.",
            },
            {
                question: "How do I change the appearance of the application?",
                answer: "Open Settings from the sidebar and use the Appearance section to change the available theme preferences.",
            },
        ],
    },
];

function HelpModal({ onClose }: HelpModalProps) {
    const { theme } = useTheme();
    const isDark = theme === "dark";

    const [activeSection, setActiveSection] = useState("getting-started");
    const [searchQuery, setSearchQuery] = useState("");
    const [expandedItem, setExpandedItem] = useState<string | null>(null);

    useEffect(() => {
        function handleEscape(event: KeyboardEvent) {
            if (event.key === "Escape") {
                onClose();
            }
        }

        window.addEventListener("keydown", handleEscape);

        return () => {
            window.removeEventListener("keydown", handleEscape);
        };
    }, [onClose]);

    const filteredSections = useMemo(() => {
        const query = searchQuery.trim().toLowerCase();

        if (!query) {
            return helpSections;
        }

        return helpSections
            .map((section) => ({
                ...section,
                items: section.items.filter(
                    (item) =>
                        item.question.toLowerCase().includes(query) ||
                        item.answer.toLowerCase().includes(query) ||
                        section.title.toLowerCase().includes(query)
                ),
            }))
            .filter((section) => section.items.length > 0);
    }, [searchQuery]);

    const currentSection = filteredSections.find(
        (section) => section.id === activeSection
    );

    const panelClass = isDark
        ? "border-white/[0.08] bg-[#111114] text-zinc-100"
        : "border-zinc-200 bg-white text-zinc-900";

    const mutedText = isDark ? "text-zinc-400" : "text-zinc-500";

    const itemClass = isDark
        ? "border-white/[0.07] bg-white/[0.02] hover:bg-white/[0.04]"
        : "border-zinc-200 bg-white hover:bg-zinc-50";

    function handleSectionChange(sectionId: string) {
        setActiveSection(sectionId);
        setExpandedItem(null);
    }

    return (
        <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-3 backdrop-blur-sm sm:p-5"
            onMouseDown={(event) => {
                if (event.target === event.currentTarget) {
                    onClose();
                }
            }}
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="help-modal-title"
                className={`flex max-h-[min(760px,92dvh)] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border shadow-2xl ${panelClass}`}
            >
                {/* Header */}
                <div className={`flex shrink-0 items-center justify-between border-b px-5 py-4 sm:px-6 ${
                    isDark ? "border-white/[0.07]" : "border-zinc-200"
                }`}>
                    <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-500/15 text-violet-500">
                            <CircleHelp size={21} />
                        </div>

                        <div>
                            <h2
                                id="help-modal-title"
                                className="text-base font-semibold"
                            >
                                Help & Support
                            </h2>
                            <p className={`mt-0.5 text-xs ${mutedText}`}>
                                Learn how to use Sightline AI
                            </p>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close help"
                        className={`flex h-9 w-9 items-center justify-center rounded-lg transition ${
                            isDark
                                ? "text-zinc-400 hover:bg-white/[0.07] hover:text-white"
                                : "text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
                        }`}
                    >
                        <X size={19} />
                    </button>
                </div>

                {/* Search */}
                <div className={`shrink-0 border-b px-5 py-4 sm:px-6 ${
                    isDark ? "border-white/[0.07]" : "border-zinc-200"
                }`}>
                    <div className={`flex h-11 items-center gap-3 rounded-xl border px-3 ${
                        isDark
                            ? "border-white/[0.08] bg-white/[0.03]"
                            : "border-zinc-200 bg-zinc-50"
                    }`}>
                        <Search size={17} className={mutedText} />

                        <input
                            type="text"
                            value={searchQuery}
                            onChange={(event) => {
                                setSearchQuery(event.target.value);
                                setExpandedItem(null);
                            }}
                            placeholder="Search help articles..."
                            className={`min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-zinc-500 ${
                                isDark ? "text-zinc-100" : "text-zinc-900"
                            }`}
                        />

                        {searchQuery && (
                            <button
                                type="button"
                                onClick={() => setSearchQuery("")}
                                className={mutedText}
                                aria-label="Clear search"
                            >
                                <X size={15} />
                            </button>
                        )}
                    </div>
                </div>

                {/* Content */}
                <div className="flex min-h-0 flex-1 flex-col sm:flex-row">
                    {/* Navigation */}
                    <nav className={`flex shrink-0 gap-1 overflow-x-auto border-b p-3 sm:w-[220px] sm:flex-col sm:overflow-y-auto sm:border-b-0 sm:border-r ${
                        isDark ? "border-white/[0.07]" : "border-zinc-200"
                    }`}>
                        {helpSections.map((section) => {
                            const Icon = section.icon;
                            const isActive = activeSection === section.id;

                            const hasResults = filteredSections.some(
                                (filtered) => filtered.id === section.id
                            );

                            if (searchQuery && !hasResults) {
                                return null;
                            }

                            return (
                                <button
                                    key={section.id}
                                    type="button"
                                    onClick={() => handleSectionChange(section.id)}
                                    className={`flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-xs font-medium transition sm:w-full ${
                                        isActive
                                            ? "bg-violet-500/15 text-violet-500"
                                            : isDark
                                                ? "text-zinc-400 hover:bg-white/[0.05] hover:text-zinc-200"
                                                : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900"
                                    }`}
                                >
                                    <Icon size={16} />
                                    <span className="whitespace-nowrap">
                                        {section.title}
                                    </span>
                                </button>
                            );
                        })}
                    </nav>

                    {/* Articles */}
                    <div className="min-h-0 min-w-0 flex-1 overflow-y-auto p-5 sm:p-6">
                        {searchQuery ? (
                            <>
                                <div className="mb-5">
                                    <h3 className="text-lg font-semibold">
                                        Search results
                                    </h3>
                                    <p className={`mt-1 text-xs ${mutedText}`}>
                                        {filteredSections.reduce(
                                            (total, section) =>
                                                total + section.items.length,
                                            0
                                        )}{" "}
                                        results found
                                    </p>
                                </div>

                                {filteredSections.length === 0 ? (
                                    <div className="py-14 text-center">
                                        <Search
                                            size={28}
                                            className={`mx-auto mb-3 ${mutedText}`}
                                        />
                                        <p className="text-sm font-medium">
                                            No results found
                                        </p>
                                        <p className={`mt-1 text-xs ${mutedText}`}>
                                            Try searching with different keywords.
                                        </p>
                                    </div>
                                ) : (
                                    <div className="space-y-6">
                                        {filteredSections.map((section) => (
                                            <section key={section.id}>
                                                <h4 className="mb-3 text-xs font-semibold uppercase tracking-wider text-violet-500">
                                                    {section.title}
                                                </h4>

                                                <div className="space-y-2">
                                                    {section.items.map((item) => {
                                                        const itemId = `${section.id}-${item.question}`;
                                                        const isExpanded =
                                                            expandedItem === itemId;

                                                        return (
                                                            <div
                                                                key={itemId}
                                                                className={`overflow-hidden rounded-xl border ${itemClass}`}
                                                            >
                                                                <button
                                                                    type="button"
                                                                    onClick={() =>
                                                                        setExpandedItem(
                                                                            isExpanded
                                                                                ? null
                                                                                : itemId
                                                                        )
                                                                    }
                                                                    className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left"
                                                                >
                                                                    <span className="text-sm font-medium">
                                                                        {item.question}
                                                                    </span>

                                                                    <ChevronDown
                                                                        size={16}
                                                                        className={`shrink-0 transition-transform ${
                                                                            isExpanded
                                                                                ? "rotate-180"
                                                                                : ""
                                                                        } ${mutedText}`}
                                                                    />
                                                                </button>

                                                                {isExpanded && (
                                                                    <p className={`border-t px-4 py-3 text-xs leading-6 ${
                                                                        isDark
                                                                            ? "border-white/[0.06] text-zinc-400"
                                                                            : "border-zinc-200 text-zinc-600"
                                                                    }`}>
                                                                        {item.answer}
                                                                    </p>
                                                                )}
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                            </section>
                                        ))}
                                    </div>
                                )}
                            </>
                        ) : currentSection ? (
                            <>
                                <div className="mb-6">
                                    <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-violet-500/15 text-violet-500">
                                        {(() => {
                                            const Icon = currentSection.icon;
                                            return <Icon size={22} />;
                                        })()}
                                    </div>

                                    <h3 className="text-lg font-semibold">
                                        {currentSection.title}
                                    </h3>

                                    <p className={`mt-1 text-xs ${mutedText}`}>
                                        {currentSection.description}
                                    </p>
                                </div>

                                <div className="space-y-2">
                                    {currentSection.items.map((item) => {
                                        const itemId = `${currentSection.id}-${item.question}`;
                                        const isExpanded =
                                            expandedItem === itemId;

                                        return (
                                            <div
                                                key={itemId}
                                                className={`overflow-hidden rounded-xl border ${itemClass}`}
                                            >
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        setExpandedItem(
                                                            isExpanded
                                                                ? null
                                                                : itemId
                                                        )
                                                    }
                                                    className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left"
                                                >
                                                    <span className="text-sm font-medium">
                                                        {item.question}
                                                    </span>

                                                    <ChevronDown
                                                        size={16}
                                                        className={`shrink-0 transition-transform ${
                                                            isExpanded
                                                                ? "rotate-180"
                                                                : ""
                                                        } ${mutedText}`}
                                                    />
                                                </button>

                                                {isExpanded && (
                                                    <p className={`border-t px-4 py-3 text-xs leading-6 ${
                                                        isDark
                                                            ? "border-white/[0.06] text-zinc-400"
                                                            : "border-zinc-200 text-zinc-600"
                                                    }`}>
                                                        {item.answer}
                                                    </p>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            </>
                        ) : null}
                    </div>
                </div>

                {/* Footer */}
                <div className={`flex shrink-0 items-center justify-between gap-3 border-t px-5 py-3 sm:px-6 ${
                    isDark ? "border-white/[0.07]" : "border-zinc-200"
                }`}>
                    <p className={`text-[10px] ${mutedText}`}>
                        Sightline AI Help Center
                    </p>

                    <button
                        type="button"
                        onClick={onClose}
                        className="rounded-lg bg-violet-600 px-4 py-2 text-xs font-medium text-white transition hover:bg-violet-500"
                    >
                        Got it
                    </button>
                </div>
            </div>
        </div>
    );
}

export default HelpModal;
