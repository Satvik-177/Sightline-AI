import { useEffect, useState } from "react";
import {
    X,
    UserRound,
    Mail,
    ShieldCheck,
    Moon,
    Sun,
    LogOut,
    LoaderCircle,
    Brain,
    Trash2,
    RefreshCw,
    ChevronDown,
} from "lucide-react";
import { useNavigate } from "react-router-dom";

import { useAuth } from "../../context/AuthContext";
import { useTheme } from "../../context/ThemeContext";

import {
    getUserMemories,
    removeUserMemory,
    type Memory,
} from "../../services/conversation.service";


interface SettingsModalProps {
    onClose: () => void;
}


function SettingsModal({ onClose }: SettingsModalProps) {
    const { user, logout } = useAuth();
    const { theme, setTheme } = useTheme();
    const navigate = useNavigate();

    const [loggingOut, setLoggingOut] = useState(false);

    const [memories, setMemories] = useState<Memory[]>([]);
    const [loadingMemories, setLoadingMemories] = useState(true);
    const [loadingMore, setLoadingMore] = useState(false);
    const [deletingMemoryId, setDeletingMemoryId] = useState<string | null>(null);

    const [nextCursor, setNextCursor] = useState<string | null>(null);
    const [memoryError, setMemoryError] = useState("");

    const isDark = theme === "dark";


    useEffect(() => {
        let isMounted = true;

        async function loadMemories() {
            try {
                setLoadingMemories(true);
                setMemoryError("");

                const response = await getUserMemories();

                if (!isMounted) {
                    return;
                }

                setMemories(response.data);
                setNextCursor(response.nextCursor);

            } catch (error) {
                console.error("Failed to load memories:", error);

                if (isMounted) {
                    setMemoryError(
                        "Unable to load memories. Please try again."
                    );
                }

            } finally {
                if (isMounted) {
                    setLoadingMemories(false);
                }
            }
        }

        void loadMemories();

        return () => {
            isMounted = false;
        };
    }, []);


    async function handleLogout() {
        if (loggingOut) {
            return;
        }

        try {
            setLoggingOut(true);
            await logout();
            onClose();
            navigate("/login", { replace: true });

        } catch {
            window.alert("Unable to log out. Please try again.");

        } finally {
            setLoggingOut(false);
        }
    }


    async function handleLoadMore() {
        if (!nextCursor || loadingMore) {
            return;
        }

        try {
            setLoadingMore(true);
            setMemoryError("");

            const response = await getUserMemories(nextCursor);

            setMemories((previousMemories) => [
                ...previousMemories,
                ...response.data,
            ]);

            setNextCursor(response.nextCursor);

        } catch (error) {
            console.error("Failed to load more memories:", error);

            setMemoryError(
                "Unable to load more memories. Please try again."
            );

        } finally {
            setLoadingMore(false);
        }
    }


    async function handleDeleteMemory(memory: Memory) {
        const confirmed = window.confirm(
            "Delete this memory? The original conversation message will remain available."
        );

        if (!confirmed) {
            return;
        }

        try {
            setDeletingMemoryId(memory.messageId);
            setMemoryError("");

            await removeUserMemory(memory.messageId);

            setMemories((previousMemories) =>
                previousMemories.filter(
                    (item) => item.messageId !== memory.messageId
                )
            );

        } catch (error) {
            console.error("Failed to delete memory:", error);

            setMemoryError(
                "Unable to delete this memory. Please try again."
            );

        } finally {
            setDeletingMemoryId(null);
        }
    }


    function formatMemoryDate(date: string): string {
        const parsedDate = new Date(date);

        if (Number.isNaN(parsedDate.getTime())) {
            return "Date unavailable";
        }

        return parsedDate.toLocaleString(undefined, {
            dateStyle: "medium",
            timeStyle: "short",
        });
    }


    async function handleRetryMemories() {
        try {
            setLoadingMemories(true);
            setMemoryError("");

            const response = await getUserMemories();

            setMemories(response.data);
            setNextCursor(response.nextCursor);

        } catch (error) {
            console.error("Failed to reload memories:", error);

            setMemoryError(
                "Unable to load memories. Please try again."
            );

        } finally {
            setLoadingMemories(false);
        }
    }


    return (
        <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
            onMouseDown={(event) => {
                if (event.target === event.currentTarget) {
                    onClose();
                }
            }}
        >
            <div
                className={`flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border shadow-2xl ${
                    isDark
                        ? "border-white/[0.08] bg-[#151519] text-zinc-100"
                        : "border-zinc-200 bg-white text-zinc-900"
                }`}
            >
                <div
                    className={`flex shrink-0 items-center justify-between border-b px-6 py-5 ${
                        isDark
                            ? "border-white/[0.06]"
                            : "border-zinc-200"
                    }`}
                >
                    <div>
                        <h2 className="text-lg font-semibold">
                            Settings
                        </h2>

                        <p className="mt-1 text-xs text-zinc-500">
                            Manage your account and preferences.
                        </p>
                    </div>

                    <button
                        type="button"
                        onClick={onClose}
                        className={`flex h-8 w-8 items-center justify-center rounded-lg transition ${
                            isDark
                                ? "text-zinc-400 hover:bg-white/[0.06] hover:text-white"
                                : "text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
                        }`}
                        aria-label="Close settings"
                    >
                        <X size={18} />
                    </button>
                </div>


                <div className="space-y-6 overflow-y-auto p-6">

                    {/* Account Section */}
                    <section>
                        <div className="mb-3 flex items-center gap-2">
                            <UserRound
                                size={16}
                                className="text-violet-500"
                            />

                            <h3 className="text-sm font-semibold">
                                Account
                            </h3>
                        </div>

                        <div
                            className={`space-y-4 rounded-xl border p-4 ${
                                isDark
                                    ? "border-white/[0.06] bg-white/[0.02]"
                                    : "border-zinc-200 bg-zinc-50"
                            }`}
                        >
                            <div className="flex items-center gap-3">
                                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-violet-500/15 text-violet-500">
                                    <UserRound size={21} />
                                </div>

                                <div className="min-w-0">
                                    <p className="truncate text-sm font-semibold">
                                        {user?.name || "User"}
                                    </p>

                                    <p className="text-xs text-zinc-500">
                                        Personal account
                                    </p>
                                </div>
                            </div>

                            <div className="flex items-center gap-3">
                                <Mail
                                    size={15}
                                    className="shrink-0 text-zinc-500"
                                />

                                <div className="min-w-0">
                                    <p className="text-[10px] uppercase tracking-wider text-zinc-500">
                                        Email
                                    </p>

                                    <p className="truncate text-sm">
                                        {user?.email || "Not available"}
                                    </p>
                                </div>
                            </div>

                            <div className="flex items-center gap-3">
                                <ShieldCheck
                                    size={15}
                                    className="shrink-0 text-zinc-500"
                                />

                                <div>
                                    <p className="text-[10px] uppercase tracking-wider text-zinc-500">
                                        Account role
                                    </p>

                                    <p className="text-sm capitalize">
                                        {user?.role || "User"}
                                    </p>
                                </div>
                            </div>
                        </div>
                    </section>


                    {/* Appearance Section */}
                    <section>
                        <div className="mb-3 flex items-center gap-2">
                            {isDark ? (
                                <Moon
                                    size={16}
                                    className="text-violet-500"
                                />
                            ) : (
                                <Sun
                                    size={16}
                                    className="text-violet-500"
                                />
                            )}

                            <h3 className="text-sm font-semibold">
                                Appearance
                            </h3>
                        </div>

                        <div
                            className={`flex items-center justify-between gap-4 rounded-xl border p-4 ${
                                isDark
                                    ? "border-white/[0.06] bg-white/[0.02]"
                                    : "border-zinc-200 bg-zinc-50"
                            }`}
                        >
                            <div>
                                <p className="text-sm font-medium">
                                    Theme
                                </p>

                                <p className="mt-1 text-xs text-zinc-500">
                                    Choose how Sightline AI looks.
                                </p>
                            </div>

                            <div
                                className={`flex shrink-0 rounded-lg border p-1 ${
                                    isDark
                                        ? "border-white/[0.08] bg-black/20"
                                        : "border-zinc-200 bg-white"
                                }`}
                            >
                                <button
                                    type="button"
                                    onClick={() => setTheme("light")}
                                    className={`flex items-center gap-1.5 rounded-md px-3 py-2 text-xs transition ${
                                        !isDark
                                            ? "bg-violet-600 text-white"
                                            : "text-zinc-400 hover:text-white"
                                    }`}
                                >
                                    <Sun size={14} />
                                    Light
                                </button>

                                <button
                                    type="button"
                                    onClick={() => setTheme("dark")}
                                    className={`flex items-center gap-1.5 rounded-md px-3 py-2 text-xs transition ${
                                        isDark
                                            ? "bg-violet-600 text-white"
                                            : "text-zinc-500 hover:text-zinc-900"
                                    }`}
                                >
                                    <Moon size={14} />
                                    Dark
                                </button>
                            </div>
                        </div>
                    </section>


                    {/* Memory Management Section */}
                    <section>
                        <div className="mb-3 flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <Brain
                                    size={16}
                                    className="text-violet-500"
                                />

                                <h3 className="text-sm font-semibold">
                                    Memory Management
                                </h3>
                            </div>

                            <span className="text-xs text-zinc-500">
                                {memories.length} loaded
                            </span>
                        </div>

                        <div
                            className={`rounded-xl border p-4 ${
                                isDark
                                    ? "border-white/[0.06] bg-white/[0.02]"
                                    : "border-zinc-200 bg-zinc-50"
                            }`}
                        >
                            <p className="mb-4 text-xs leading-relaxed text-zinc-500">
                                These are conversation memories used by
                                Sightline AI to provide relevant context
                                in future responses.
                            </p>


                            {loadingMemories ? (
                                <div className="flex flex-col items-center justify-center gap-3 py-8">
                                    <LoaderCircle
                                        size={22}
                                        className="animate-spin text-violet-500"
                                    />

                                    <p className="text-xs text-zinc-500">
                                        Loading your memories...
                                    </p>
                                </div>

                            ) : memoryError && memories.length === 0 ? (
                                <div className="flex flex-col items-center gap-3 py-6 text-center">
                                    <p className="text-sm text-red-400">
                                        {memoryError}
                                    </p>

                                    <button
                                        type="button"
                                        onClick={() => void handleRetryMemories()}
                                        className="flex items-center gap-2 rounded-lg border border-white/[0.08] px-3 py-2 text-xs transition hover:bg-white/[0.05]"
                                    >
                                        <RefreshCw size={13} />
                                        Try again
                                    </button>
                                </div>

                            ) : memories.length === 0 ? (
                                <div className="flex flex-col items-center justify-center gap-3 py-8 text-center">
                                    <div className="flex h-11 w-11 items-center justify-center rounded-full bg-violet-500/10 text-violet-500">
                                        <Brain size={21} />
                                    </div>

                                    <p className="text-sm font-medium">
                                        No memories yet
                                    </p>

                                    <p className="max-w-xs text-xs leading-relaxed text-zinc-500">
                                        As you chat with Sightline AI,
                                        relevant conversation memories
                                        will appear here.
                                    </p>
                                </div>

                            ) : (
                                <div className="space-y-3">
                                    {memories.map((memory) => (
                                        <div
                                            key={memory.id}
                                            className={`rounded-lg border p-3 ${
                                                isDark
                                                    ? "border-white/[0.06] bg-black/10"
                                                    : "border-zinc-200 bg-white"
                                            }`}
                                        >
                                            <div className="flex items-start justify-between gap-3">
                                                <p className="min-w-0 flex-1 whitespace-pre-wrap break-words text-sm leading-relaxed">
                                                    {memory.content}
                                                </p>

                                                <button
                                                    type="button"
                                                    onClick={() => void handleDeleteMemory(memory)}
                                                    disabled={
                                                        deletingMemoryId !== null
                                                    }
                                                    title="Delete memory"
                                                    aria-label="Delete memory"
                                                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-zinc-500 transition hover:bg-red-500/10 hover:text-red-400 disabled:cursor-not-allowed disabled:opacity-40"
                                                >
                                                    {deletingMemoryId === memory.messageId ? (
                                                        <LoaderCircle
                                                            size={15}
                                                            className="animate-spin"
                                                        />
                                                    ) : (
                                                        <Trash2 size={15} />
                                                    )}
                                                </button>
                                            </div>

                                            <p className="mt-3 text-[10px] text-zinc-500">
                                                {formatMemoryDate(memory.createdAt)}
                                            </p>
                                        </div>
                                    ))}
                                </div>
                            )}


                            {memoryError && memories.length > 0 && (
                                <p className="mt-3 text-xs text-red-400">
                                    {memoryError}
                                </p>
                            )}


                            {nextCursor && !loadingMemories && (
                                <button
                                    type="button"
                                    onClick={() => void handleLoadMore()}
                                    disabled={loadingMore}
                                    className={`mt-4 flex w-full items-center justify-center gap-2 rounded-lg border px-3 py-2.5 text-xs font-medium transition disabled:cursor-not-allowed disabled:opacity-50 ${
                                        isDark
                                            ? "border-white/[0.08] text-zinc-300 hover:bg-white/[0.05]"
                                            : "border-zinc-200 text-zinc-700 hover:bg-zinc-100"
                                    }`}
                                >
                                    {loadingMore ? (
                                        <LoaderCircle
                                            size={14}
                                            className="animate-spin"
                                        />
                                    ) : (
                                        <ChevronDown size={14} />
                                    )}

                                    {loadingMore
                                        ? "Loading..."
                                        : "Load more memories"}
                                </button>
                            )}
                        </div>
                    </section>


                    {/* Logout Section */}
                    <section
                        className={`border-t pt-5 ${
                            isDark
                                ? "border-white/[0.06]"
                                : "border-zinc-200"
                        }`}
                    >
                        <button
                            type="button"
                            onClick={() => void handleLogout()}
                            disabled={loggingOut}
                            className="flex w-full items-center justify-center gap-2 rounded-lg border border-red-500/20 bg-red-500/[0.06] px-4 py-3 text-sm font-medium text-red-400 transition hover:bg-red-500/10 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                            {loggingOut ? (
                                <LoaderCircle
                                    size={16}
                                    className="animate-spin"
                                />
                            ) : (
                                <LogOut size={16} />
                            )}

                            {loggingOut ? "Logging out..." : "Log out"}
                        </button>
                    </section>

                </div>
            </div>
        </div>
    );
}


export default SettingsModal;
