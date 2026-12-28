import { useEffect, useRef, useState } from "react";
import type { ReactNode, PointerEvent as ReactPointerEvent } from "react";

import Sidebar from "./Sidebar";
import type { Conversation } from "../../services/conversation.service";

interface MainLayoutProps {
    children: ReactNode;
    conversations: Conversation[];
    activeConversationId: string | null;
    conversationsLoading: boolean;
    conversationsError: string;
    creatingConversation: boolean;
    onNewChat: () => void;
    onSelectConversation: (conversationId: string) => void;
    onRetryConversations: () => void;
    onRenameConversation: (
        conversationId: string,
        title: string
    ) => Promise<void>;
    onDeleteConversation: (conversationId: string) => Promise<void>;
}

// Collapsed (icon-only) width.
const COLLAPSED_SIDEBAR_WIDTH = 76;

// Expanded width range. Widths between collapsed and the minimum
// expanded width are never used, because the labels would not fit.
const MIN_EXPANDED_SIDEBAR_WIDTH = 200;
const DEFAULT_SIDEBAR_WIDTH = 260;
const MAX_SIDEBAR_WIDTH = 360;

// Dragging below this width snaps the sidebar to the collapsed state.
const COLLAPSE_SNAP_WIDTH = 140;

function MainLayout({
    children,
    conversations,
    activeConversationId,
    conversationsLoading,
    conversationsError,
    creatingConversation,
    onNewChat,
    onSelectConversation,
    onRetryConversations,
    onRenameConversation,
    onDeleteConversation,
}: MainLayoutProps) {
    const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
    const [sidebarWidth, setSidebarWidth] = useState(
        DEFAULT_SIDEBAR_WIDTH
    );
    const [isResizing, setIsResizing] = useState(false);

    const resizeStartRef = useRef<{
        startX: number;
        startWidth: number;
    } | null>(null);

    const sidebarCollapsed =
        sidebarWidth <= COLLAPSED_SIDEBAR_WIDTH;

    useEffect(() => {
        function handleOpenSidebar() {
            setMobileSidebarOpen(true);
        }

        window.addEventListener(
            "sightline:open-sidebar",
            handleOpenSidebar
        );

        return () => {
            window.removeEventListener(
                "sightline:open-sidebar",
                handleOpenSidebar
            );
        };
    }, []);

    useEffect(() => {
        if (!mobileSidebarOpen) {
            return;
        }

        function handleEscape(event: KeyboardEvent) {
            if (event.key === "Escape") {
                setMobileSidebarOpen(false);
            }
        }

        window.addEventListener("keydown", handleEscape);

        return () => {
            window.removeEventListener("keydown", handleEscape);
        };
    }, [mobileSidebarOpen]);

    useEffect(() => {
        if (!isResizing) {
            return;
        }

        // Uses the global DOM PointerEvent because this listener
        // is attached to document, not to a React element.
        function handlePointerMove(event: PointerEvent) {
            const resizeStart = resizeStartRef.current;

            if (!resizeStart) {
                return;
            }

            const rawWidth =
                resizeStart.startWidth +
                event.clientX -
                resizeStart.startX;

            if (rawWidth < COLLAPSE_SNAP_WIDTH) {
                setSidebarWidth(COLLAPSED_SIDEBAR_WIDTH);
                return;
            }

            setSidebarWidth(
                Math.min(
                    MAX_SIDEBAR_WIDTH,
                    Math.max(MIN_EXPANDED_SIDEBAR_WIDTH, rawWidth)
                )
            );
        }

        function handlePointerUp() {
            resizeStartRef.current = null;
            setIsResizing(false);
        }

        document.addEventListener("pointermove", handlePointerMove);
        document.addEventListener("pointerup", handlePointerUp);
        document.addEventListener("pointercancel", handlePointerUp);

        document.body.style.cursor = "col-resize";
        document.body.style.userSelect = "none";

        return () => {
            document.removeEventListener("pointermove", handlePointerMove);
            document.removeEventListener("pointerup", handlePointerUp);
            document.removeEventListener("pointercancel", handlePointerUp);

            document.body.style.cursor = "";
            document.body.style.userSelect = "";
        };
    }, [isResizing]);

    // Uses the React PointerEvent because this is passed as a JSX prop.
    function handleResizeStart(event: ReactPointerEvent<HTMLDivElement>) {
        if (event.button !== 0) {
            return;
        }

        event.preventDefault();

        resizeStartRef.current = {
            startX: event.clientX,
            startWidth: sidebarWidth,
        };

        setIsResizing(true);
    }

    function handleToggleSidebar() {
        setSidebarWidth((currentWidth) =>
            currentWidth <= COLLAPSED_SIDEBAR_WIDTH
                ? DEFAULT_SIDEBAR_WIDTH
                : COLLAPSED_SIDEBAR_WIDTH
        );
    }

    function handleNewChat() {
        setMobileSidebarOpen(false);
        onNewChat();
    }

    function handleSelectConversation(conversationId: string) {
        setMobileSidebarOpen(false);
        onSelectConversation(conversationId);
    }

    return (
        <div className="flex h-[100dvh] w-full overflow-hidden bg-[#09090b] text-zinc-100">
            {mobileSidebarOpen && (
                <button
                    type="button"
                    aria-label="Close sidebar"
                    onClick={() => setMobileSidebarOpen(false)}
                    className="fixed inset-0 z-40 bg-black/60 backdrop-blur-[2px] md:hidden"
                />
            )}

            <Sidebar
                conversations={conversations}
                activeConversationId={activeConversationId}
                conversationsLoading={conversationsLoading}
                conversationsError={conversationsError}
                creatingConversation={creatingConversation}
                mobileOpen={mobileSidebarOpen}
                collapsed={sidebarCollapsed}
                sidebarWidth={sidebarWidth}
                onToggleCollapse={handleToggleSidebar}
                onResizeStart={handleResizeStart}
                onCloseMobile={() => setMobileSidebarOpen(false)}
                onNewChat={handleNewChat}
                onSelectConversation={handleSelectConversation}
                onRetryConversations={onRetryConversations}
                onRenameConversation={onRenameConversation}
                onDeleteConversation={onDeleteConversation}
            />

            <main className="flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
                {children}
            </main>
        </div>
    );
}

export default MainLayout;