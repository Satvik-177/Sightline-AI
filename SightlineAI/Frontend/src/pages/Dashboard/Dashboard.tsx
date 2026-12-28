import { useCallback, useEffect, useRef, useState } from "react";
import {
    Check,
    Copy,
    Download,
    FileText,
    ImageOff,
    Pencil,
    RefreshCw,
} from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { useLocation, useNavigate } from "react-router-dom";

import MainLayout from "../../components/layout/MainLayout";
import ChatHeader from "../../components/chat/ChatHeader";
import WelcomeScreen from "../../components/chat/WelcomeScreen";
import ChatInput from "../../components/chat/ChatInput";

import {
    getConversations,
    createConversation,
    getConversationMessages,
    streamMessage,
    regenerateMessage,
    sendImageMessage,
    sendDocumentMessage,
    downloadMessageDocument,
    updateConversationTitle,
    removeConversation,
    prepareMessageEdit,
    type Conversation,
    type ChatMessage,
} from "../../services/conversation.service";

import {
    loadImagePreview,
    saveImagePreview,
} from "../../utils/imagePreviewStore";

type LocalImagePreview = {
    url: string;
    filename: string;
};

function formatFileSize(bytes: number): string {
    if (bytes < 1024) {
        return `${bytes} B`;
    }

    if (bytes < 1024 * 1024) {
        return `${(bytes / 1024).toFixed(1)} KB`;
    }

    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}


function Dashboard() {
    const location = useLocation();
    const navigate = useNavigate();

    const [conversations, setConversations] = useState<Conversation[]>([]);
    const [messages, setMessages] = useState<ChatMessage[]>([]);

    const [activeConversationId, setActiveConversationId] =
        useState<string | null>(null);

    const [conversationsLoading, setConversationsLoading] =
        useState(true);

    const [conversationsError, setConversationsError] = useState("");

    const [messagesLoading, setMessagesLoading] = useState(false);
    const [messagesLoadError, setMessagesLoadError] = useState("");

    const [creatingConversation, setCreatingConversation] = useState(false);
    const [isSending, setIsSending] = useState(false);

    // Stores the prompt selected from the WelcomeScreen suggestion cards.
    const [suggestedPrompt, setSuggestedPrompt] = useState("");

    const [copiedMessageId, setCopiedMessageId] = useState<string | null>(
        null
    );

    const [regeneratingMessageId, setRegeneratingMessageId] =
        useState<string | null>(null);

    const [editingMessage, setEditingMessage] =
        useState<ChatMessage | null>(null);

    const [error, setError] = useState("");

    // Image previews of uploaded images, keyed by message ID. They are
    // created from the uploaded File and restored from IndexedDB after
    // a refresh, so no backend image endpoint is needed.
    const [localImagePreviews, setLocalImagePreviews] = useState<
        Record<string, LocalImagePreview>
    >({});

    const localImagePreviewsRef = useRef<Map<string, string>>(new Map());

    // Message IDs already looked up in IndexedDB (avoids repeated reads).
    const checkedPreviewIdsRef = useRef<Set<string>>(new Set());

    const chatScrollRef = useRef<HTMLDivElement>(null);
    const shouldAutoScrollRef = useRef(true);

    const activeAbortControllerRef = useRef<AbortController | null>(null);

    const messageContentRefs = useRef(
        new Map<string, HTMLDivElement>()
    );


    // Release image previews when the active conversation changes.
    useEffect(() => {
        for (const previewUrl of localImagePreviewsRef.current.values()) {
            URL.revokeObjectURL(previewUrl);
        }

        localImagePreviewsRef.current.clear();
        checkedPreviewIdsRef.current.clear();
        setLocalImagePreviews({});
    }, [activeConversationId]);


    // Restore image previews of saved messages from IndexedDB.
    useEffect(() => {
        if (!activeConversationId) {
            return;
        }

        let cancelled = false;

        const idsToCheck = messages
            .filter(
                (message) =>
                    message.role === "user" &&
                    !message._id.startsWith("temp-") &&
                    !localImagePreviewsRef.current.has(message._id) &&
                    !checkedPreviewIdsRef.current.has(message._id)
            )
            .map((message) => message._id);

        if (idsToCheck.length === 0) {
            return;
        }

        async function restorePreviews(): Promise<void> {
            for (const messageId of idsToCheck) {
                checkedPreviewIdsRef.current.add(messageId);

                const stored = await loadImagePreview(messageId);

                if (cancelled) {
                    return;
                }

                if (!stored) {
                    continue;
                }

                if (localImagePreviewsRef.current.has(messageId)) {
                    continue;
                }

                const previewUrl = URL.createObjectURL(stored.blob);

                localImagePreviewsRef.current.set(messageId, previewUrl);

                setLocalImagePreviews((previous) => ({
                    ...previous,
                    [messageId]: {
                        url: previewUrl,
                        filename: stored.filename,
                    },
                }));
            }
        }

        void restorePreviews();

        return () => {
            cancelled = true;
        };
    }, [messages, activeConversationId]);


    // Release all remaining preview URLs when Dashboard unmounts.
    useEffect(() => {
        return () => {
            for (const previewUrl of localImagePreviewsRef.current.values()) {
                URL.revokeObjectURL(previewUrl);
            }

            localImagePreviewsRef.current.clear();
        };
    }, []);


    // Clear the selected prompt after ChatInput has applied it.
    const handlePromptApplied = useCallback(() => {
        setSuggestedPrompt("");
    }, []);


    // Load conversations when Dashboard mounts or when retry is requested.
    const loadConversations = useCallback(async () => {
        try {
            setConversationsLoading(true);
            setConversationsError("");

            const data = await getConversations();

            setConversations(data);
        } catch (loadError) {
            console.error("Conversation history loading failed:", loadError);

            setConversationsError(
                "Unable to load your conversations."
            );
        } finally {
            setConversationsLoading(false);
        }
    }, []);

    useEffect(() => {
        void loadConversations();
    }, [loadConversations]);


    // Follow new content only when the user is near the bottom.
    useEffect(() => {
        const container = chatScrollRef.current;

        if (!container || !shouldAutoScrollRef.current) {
            return;
        }

        container.scrollTop = container.scrollHeight;
    }, [messages, isSending, messagesLoading]);


    // Stop the active AI generation or upload request.
    function handleStopGeneration(): void {
        const controller = activeAbortControllerRef.current;

        if (!controller || controller.signal.aborted) {
            return;
        }

        controller.abort();
    }


    // Copy the rendered response with its formatting.
    async function handleCopyMessage(messageId: string): Promise<void> {
        const messageElement = messageContentRefs.current.get(messageId);

        if (!messageElement) {
            setError("Unable to copy this message.");
            return;
        }

        try {
            const htmlContent = messageElement.innerHTML;
            const plainTextContent = messageElement.innerText;

            if (
                navigator.clipboard &&
                typeof navigator.clipboard.write === "function" &&
                typeof ClipboardItem !== "undefined"
            ) {
                const clipboardItem = new ClipboardItem({
                    "text/html": new Blob(
                        [htmlContent],
                        { type: "text/html" }
                    ),
                    "text/plain": new Blob(
                        [plainTextContent],
                        { type: "text/plain" }
                    ),
                });

                await navigator.clipboard.write([clipboardItem]);
            } else {
                await navigator.clipboard.writeText(plainTextContent);
            }

            setCopiedMessageId(messageId);

            window.setTimeout(() => {
                setCopiedMessageId((current) =>
                    current === messageId ? null : current
                );
            }, 1500);
        } catch (copyError) {
            console.error("Message copy failed:", copyError);
            setError("Unable to copy this message.");
        }
    }


    // Enter edit mode for a user message.
    function handleEditMessage(message: ChatMessage): void {
        if (
            isSending ||
            messagesLoading ||
            message.role !== "user" ||
            message._id.startsWith("temp-")
        ) {
            return;
        }

        setError("");
        setEditingMessage(message);
    }


    // Cancel editing without changing the conversation.
    function handleCancelEdit(): void {
        setEditingMessage(null);
    }


    // Create a new conversation.
    async function handleNewChat() {
        if (isSending || creatingConversation) {
            return;
        }

        try {
            setCreatingConversation(true);
            setError("");
            setEditingMessage(null);

            const conversation = await createConversation();

            setConversations((previous) => [
                conversation,
                ...previous,
            ]);

            setConversationsError("");
            shouldAutoScrollRef.current = true;
            setActiveConversationId(conversation._id);
            setMessages([]);
            setMessagesLoadError("");
        } catch (createError) {
            console.error("Conversation creation failed:", createError);
            setError("Unable to create a new conversation.");
        } finally {
            setCreatingConversation(false);
        }
    }


    // Select a conversation and load its messages.
    const handleSelectConversation = useCallback(
        async (conversationId: string) => {
            navigate("/", { replace: true, state: null });

            if (
                conversationId === activeConversationId ||
                isSending ||
                messagesLoading
            ) {
                return;
            }

            try {
                shouldAutoScrollRef.current = true;

                setEditingMessage(null);
                setActiveConversationId(conversationId);
                setMessages([]);
                setMessagesLoadError("");
                setMessagesLoading(true);
                setError("");

                const conversationMessages =
                    await getConversationMessages(conversationId);

                setMessages(conversationMessages);
            } catch (loadError) {
                console.error(
                    "Conversation messages loading failed:",
                    loadError
                );

                setMessagesLoadError(
                    "Unable to load messages for this conversation."
                );
            } finally {
                setMessagesLoading(false);
            }
        },
        [
            activeConversationId,
            isSending,
            messagesLoading,
            navigate,
        ]
    );


    // Open a conversation passed from the Overview page.
    useEffect(() => {
        const conversationId = (
            location.state as { openConversationId?: string } | null
        )?.openConversationId;

        if (!conversationId) {
            return;
        }

        void handleSelectConversation(conversationId);
    }, [location.state, handleSelectConversation]);


    // Retry loading messages for the active conversation.
    async function handleRetryMessages(): Promise<void> {
        if (!activeConversationId || messagesLoading) {
            return;
        }

        try {
            setMessagesLoading(true);
            setMessagesLoadError("");

            const conversationMessages =
                await getConversationMessages(activeConversationId);

            setMessages(conversationMessages);
        } catch (loadError) {
            console.error("Message loading retry failed:", loadError);

            setMessagesLoadError(
                "Unable to load messages for this conversation."
            );
        } finally {
            setMessagesLoading(false);
        }
    }


    // Send a normal text message and receive the AI response in real time.
    async function handleSendMessage(content: string): Promise<void> {
        let conversationId = activeConversationId;

        const temporaryUserId = `temp-user-${Date.now()}`;
        const temporaryAssistantId = `temp-assistant-${Date.now()}`;

        const abortController = new AbortController();

        activeAbortControllerRef.current = abortController;

        try {
            setError("");
            setIsSending(true);
            shouldAutoScrollRef.current = true;

            if (!conversationId) {
                const conversation = await createConversation();

                conversationId = conversation._id;

                setConversations((previous) => [
                    conversation,
                    ...previous,
                ]);

                setActiveConversationId(conversationId);
            }

            if (abortController.signal.aborted) {
                return;
            }

            const optimisticUserMessage: ChatMessage = {
                _id: temporaryUserId,
                conversationId,
                role: "user",
                content,
                createdAt: new Date().toISOString(),
            };

            const optimisticAssistantMessage: ChatMessage = {
                _id: temporaryAssistantId,
                conversationId,
                role: "assistant",
                content: "",
                createdAt: new Date().toISOString(),
            };

            setMessages((previous) => [
                ...previous,
                optimisticUserMessage,
                optimisticAssistantMessage,
            ]);

            await streamMessage(
                conversationId,
                content,
                (chunk) => {
                    setMessages((previous) =>
                        previous.map((message) =>
                            message._id === temporaryAssistantId
                                ? {
                                      ...message,
                                      content: message.content + chunk,
                                  }
                                : message
                        )
                    );
                },
                abortController.signal
            );

            const savedMessages = await getConversationMessages(
                conversationId
            );

            setMessages(savedMessages);

            try {
                const updatedConversations = await getConversations();

                setConversations(updatedConversations);
                setConversationsError("");
            } catch (refreshError) {
                console.error(
                    "Sidebar refresh after message failed:",
                    refreshError
                );
            }
        } catch (sendError) {
            if (abortController.signal.aborted) {
                setError("");
            } else {
                console.error("Streaming request failed:", sendError);

                setError(
                    "Unable to get a response from Sightline AI. Please try again."
                );

                if (conversationId) {
                    try {
                        const savedMessages = await getConversationMessages(
                            conversationId
                        );

                        setMessages(savedMessages);
                    } catch {
                        setMessages((previous) =>
                            previous.filter(
                                (message) =>
                                    message._id !== temporaryUserId &&
                                    message._id !== temporaryAssistantId
                            )
                        );
                    }
                }
            }
        } finally {
            if (activeAbortControllerRef.current === abortController) {
                activeAbortControllerRef.current = null;
            }

            setIsSending(false);
        }
    }


    // Send an image and question to the multimodal backend endpoint.
    async function handleSendImage(
        image: File,
        question: string
    ): Promise<void> {
        let conversationId = activeConversationId;

        const abortController = new AbortController();

        activeAbortControllerRef.current = abortController;

        try {
            setError("");
            setIsSending(true);
            shouldAutoScrollRef.current = true;

            if (!conversationId) {
                const conversation = await createConversation();

                conversationId = conversation._id;

                setConversations((previous) => [
                    conversation,
                    ...previous,
                ]);

                setActiveConversationId(conversationId);
            }

            if (abortController.signal.aborted) {
                return;
            }

            const result = await sendImageMessage(
                conversationId,
                image,
                question,
                abortController.signal
            );

            if (abortController.signal.aborted) {
                return;
            }

            // Create a local preview from the uploaded file so the image
            // is visible right away, and keep a copy in IndexedDB so it
            // is still visible after a page refresh.
            const userMessageId = result.userMessage?._id;

            if (userMessageId) {
                const previewUrl = URL.createObjectURL(image);

                const previousPreviewUrl =
                    localImagePreviewsRef.current.get(userMessageId);

                if (previousPreviewUrl) {
                    URL.revokeObjectURL(previousPreviewUrl);
                }

                localImagePreviewsRef.current.set(
                    userMessageId,
                    previewUrl
                );

                checkedPreviewIdsRef.current.add(userMessageId);

                setLocalImagePreviews((previous) => ({
                    ...previous,
                    [userMessageId]: {
                        url: previewUrl,
                        filename: image.name,
                    },
                }));

                void saveImagePreview(userMessageId, image, image.name);
            }

            // Never let a message without an ID reach the state.
            const newMessages = [
                result.userMessage,
                result.assistantMessage,
            ].filter((message) => message && message._id);

            setMessages((previous) => [...previous, ...newMessages]);

            const savedMessages = await getConversationMessages(
                conversationId
            );

            // Preserve the attachment from the upload response if the
            // conversation history cache has not yet been refreshed.
            const messagesWithImageAttachment = savedMessages.map(
                (savedMessage) =>
                    savedMessage._id === result.userMessage?._id &&
                    !savedMessage.attachment &&
                    result.userMessage.attachment
                        ? {
                              ...savedMessage,
                              attachment: result.userMessage.attachment,
                          }
                        : savedMessage
            );

            setMessages(messagesWithImageAttachment);

            try {
                const updatedConversations = await getConversations();

                setConversations(updatedConversations);
                setConversationsError("");
            } catch (refreshError) {
                console.error(
                    "Sidebar refresh after image message failed:",
                    refreshError
                );
            }
        } catch (imageError) {
            if (abortController.signal.aborted) {
                setError("");
            } else {
                console.error("Image message request failed:", imageError);

                setError(
                    "Unable to process this image. Please check the file and try again."
                );

                if (conversationId) {
                    try {
                        const savedMessages = await getConversationMessages(
                            conversationId
                        );

                        setMessages(savedMessages);
                    } catch {
                        // Keep the current messages if history reload fails.
                    }
                }
            }

            throw imageError;
        } finally {
            if (activeAbortControllerRef.current === abortController) {
                activeAbortControllerRef.current = null;
            }

            setIsSending(false);
        }
    }


    // Send a PDF or DOCX document and its question.
    async function handleSendDocument(
        document: File,
        question: string
    ): Promise<void> {
        let conversationId = activeConversationId;

        const abortController = new AbortController();

        activeAbortControllerRef.current = abortController;

        try {
            setError("");
            setIsSending(true);
            shouldAutoScrollRef.current = true;

            if (!conversationId) {
                const conversation = await createConversation();

                conversationId = conversation._id;

                setConversations((previous) => [
                    conversation,
                    ...previous,
                ]);

                setActiveConversationId(conversationId);
            }

            if (abortController.signal.aborted) {
                return;
            }

            const result = await sendDocumentMessage(
                conversationId,
                document,
                question,
                abortController.signal
            );

            if (abortController.signal.aborted) {
                return;
            }

            const newMessages = [
                result.userMessage,
                result.assistantMessage,
            ].filter((message) => message && message._id);

            setMessages((previous) => [...previous, ...newMessages]);

            const savedMessages = await getConversationMessages(
                conversationId
            );

            setMessages(savedMessages);

            try {
                const updatedConversations = await getConversations();

                setConversations(updatedConversations);
                setConversationsError("");
            } catch (refreshError) {
                console.error(
                    "Sidebar refresh after document message failed:",
                    refreshError
                );
            }
        } catch (documentError) {
            if (abortController.signal.aborted) {
                setError("");
            } else {
                console.error(
                    "Document message request failed:",
                    documentError
                );

                setError(
                    "Unable to process this document. Please check the file and try again."
                );

                if (conversationId) {
                    try {
                        const savedMessages = await getConversationMessages(
                            conversationId
                        );

                        setMessages(savedMessages);
                    } catch {
                        // Keep the current messages if history reload fails.
                    }
                }
            }

            throw documentError;
        } finally {
            if (activeAbortControllerRef.current === abortController) {
                activeAbortControllerRef.current = null;
            }

            setIsSending(false);
        }
    }


    // Download a PDF or DOCX attachment from a user message.
    async function handleDownloadDocument(
        message: ChatMessage
    ): Promise<void> {
        if (
            !activeConversationId ||
            !message.attachment ||
            message._id.startsWith("temp-")
        ) {
            return;
        }

        try {
            setError("");

            await downloadMessageDocument(
                activeConversationId,
                message._id,
                message.attachment.filename
            );
        } catch (downloadError) {
            console.error("Document download failed:", downloadError);

            setError(
                "Unable to download this document. Please try again."
            );
        }
    }


    // Regenerate the latest assistant response.
    async function handleRegenerateMessage(
        message: ChatMessage
    ): Promise<void> {
        const conversationId = activeConversationId;

        if (
            !conversationId ||
            isSending ||
            messagesLoading ||
            message.role !== "assistant" ||
            message._id.startsWith("temp-")
        ) {
            return;
        }

        const latestMessage = messages[messages.length - 1];

        if (!latestMessage || latestMessage._id !== message._id) {
            return;
        }

        const abortController = new AbortController();

        activeAbortControllerRef.current = abortController;

        try {
            setError("");
            setIsSending(true);
            setRegeneratingMessageId(message._id);
            shouldAutoScrollRef.current = true;

            setMessages((previous) =>
                previous.map((currentMessage) =>
                    currentMessage._id === message._id
                        ? {
                              ...currentMessage,
                              content: ""
                          }
                        : currentMessage
                )
            );

            await regenerateMessage(
                conversationId,
                message._id,
                (chunk) => {
                    setMessages((previous) =>
                        previous.map((currentMessage) =>
                            currentMessage._id === message._id
                                ? {
                                      ...currentMessage,
                                      content: currentMessage.content + chunk
                                  }
                                : currentMessage
                        )
                    );
                },
                abortController.signal
            );

            const savedMessages = await getConversationMessages(
                conversationId
            );

            setMessages(savedMessages);
        } catch (regenerateError) {
            if (abortController.signal.aborted) {
                setError("");
            } else {
                console.error(
                    "Response regeneration failed:",
                    regenerateError
                );

                setError(
                    "Unable to regenerate this response. Your previous response has been preserved."
                );
            }

            try {
                const savedMessages = await getConversationMessages(
                    conversationId
                );

                setMessages(savedMessages);
            } catch (reloadError) {
                console.error(
                    "Unable to restore the saved assistant response:",
                    reloadError
                );
            }
        } finally {
            if (activeAbortControllerRef.current === abortController) {
                activeAbortControllerRef.current = null;
            }

            setRegeneratingMessageId(null);
            setIsSending(false);
        }
    }


    // If a message is being edited, truncate the old conversation
    // and send the edited content through the existing streaming flow.
    async function handleSubmitMessage(content: string): Promise<void> {
        const messageToEdit = editingMessage;

        if (!messageToEdit) {
            await handleSendMessage(content);
            return;
        }

        const conversationId = activeConversationId;

        if (!conversationId) {
            throw new Error("No active conversation to edit.");
        }

        const selectedMessageIndex = messages.findIndex(
            (message) => message._id === messageToEdit._id
        );

        if (selectedMessageIndex === -1) {
            setEditingMessage(null);
            throw new Error("The message could not be found.");
        }

        setError("");

        await prepareMessageEdit(
            conversationId,
            messageToEdit._id
        );

        setMessages((previous) =>
            previous.slice(0, selectedMessageIndex)
        );

        setEditingMessage(null);

        await handleSendMessage(content);
    }


    // Rename a conversation and update the sidebar.
    async function handleRenameConversation(
        conversationId: string,
        title: string
    ): Promise<void> {
        const updatedConversation = await updateConversationTitle(
            conversationId,
            title
        );

        setConversations((previous) =>
            previous.map((conversation) =>
                conversation._id === conversationId
                    ? updatedConversation
                    : conversation
            )
        );
    }


    // Delete a conversation and its messages.
    // The confirmation dialog is handled by the Sidebar component.
    async function handleDeleteConversation(
        conversationId: string
    ): Promise<void> {
        try {
            await removeConversation(conversationId);

            setConversations((previous) =>
                previous.filter(
                    (conversation) => conversation._id !== conversationId
                )
            );

            if (activeConversationId === conversationId) {
                setActiveConversationId(null);
                setMessages([]);
                setMessagesLoading(false);
                setMessagesLoadError("");
                setEditingMessage(null);
                shouldAutoScrollRef.current = true;
            }
        } catch (deleteError) {
            console.error("Conversation deletion failed:", deleteError);
            throw deleteError;
        }
    }


    // Export the active conversation as a Markdown file.
    function handleExportConversation(): void {
        if (
            !activeConversationId ||
            messagesLoading ||
            isSending
        ) {
            return;
        }

        const exportableMessages = messages.filter(
            (message) => !message._id.startsWith("temp-")
        );

        if (exportableMessages.length === 0) {
            setError("There are no messages to export.");
            return;
        }

        const activeConversation = conversations.find(
            (conversation) => conversation._id === activeConversationId
        );

        const conversationTitle =
            activeConversation?.title || "Sightline AI conversation";

        const markdownLines = [
            `# ${conversationTitle}`,
            "",
            `Exported from Sightline AI on ${new Date().toLocaleString()}`,
            "",
            "---",
            "",
        ];

        exportableMessages.forEach((message, index) => {
            markdownLines.push(
                `## ${message.role === "user" ? "You" : "Sightline AI"}`,
                `_${new Date(message.createdAt).toLocaleString()}_`,
                "",
                message.content,
                ""
            );

            if (index < exportableMessages.length - 1) {
                markdownLines.push("---", "");
            }
        });

        const markdownContent = markdownLines.join("\n");

        const fileBlob = new Blob(
            [markdownContent],
            { type: "text/markdown;charset=utf-8" }
        );

        const safeTitle = conversationTitle
            .trim()
            .replace(/[<>:"/\\|?*\u0000-\u001F]/g, "")
            .replace(/\s+/g, "-")
            .slice(0, 80) || "conversation";

        const dateSuffix = new Date().toISOString().slice(0, 10);

        const downloadUrl = URL.createObjectURL(fileBlob);
        const downloadLink = document.createElement("a");

        downloadLink.href = downloadUrl;
        downloadLink.download = `${safeTitle}-${dateSuffix}.md`;

        document.body.appendChild(downloadLink);
        downloadLink.click();
        downloadLink.remove();

        window.setTimeout(() => {
            URL.revokeObjectURL(downloadUrl);
        }, 1000);

        setError("");
    }


    // Export the active conversation as a structured JSON backup.
    function handleExportConversationJson(): void {
        if (
            !activeConversationId ||
            messagesLoading ||
            isSending
        ) {
            return;
        }

        const exportableMessages = messages.filter(
            (message) => !message._id.startsWith("temp-")
        );

        if (exportableMessages.length === 0) {
            setError("There are no messages to export.");
            return;
        }

        const activeConversation = conversations.find(
            (conversation) => conversation._id === activeConversationId
        );

        const conversationTitle =
            activeConversation?.title || "Sightline AI conversation";

        const exportData = {
            application: "Sightline AI",
            exportedAt: new Date().toISOString(),

            conversation: {
                id: activeConversationId,
                title: conversationTitle,
                createdAt: activeConversation?.createdAt,
                updatedAt: activeConversation?.updatedAt,
            },

            messages: exportableMessages.map((message) => ({
                id: message._id,
                conversationId: message.conversationId,
                role: message.role,
                content: message.content,
                createdAt: message.createdAt,

                ...(message.attachment
                    ? { attachment: message.attachment }
                    : {}),
            })),
        };

        const jsonContent = JSON.stringify(
            exportData,
            null,
            2
        );

        const fileBlob = new Blob(
            [jsonContent],
            { type: "application/json;charset=utf-8" }
        );

        const safeTitle = conversationTitle
            .trim()
            .replace(/[<>:"/\\|?*\u0000-\u001F]/g, "")
            .replace(/\s+/g, "-")
            .slice(0, 80) || "conversation";

        const dateSuffix = new Date().toISOString().slice(0, 10);

        const downloadUrl = URL.createObjectURL(fileBlob);
        const downloadLink = document.createElement("a");

        downloadLink.href = downloadUrl;
        downloadLink.download = `${safeTitle}-${dateSuffix}.json`;

        document.body.appendChild(downloadLink);
        downloadLink.click();
        downloadLink.remove();

        window.setTimeout(() => {
            URL.revokeObjectURL(downloadUrl);
        }, 1000);

        setError("");
    }


    // Keep the latest handlers and editing state available to the
    // global keyboard listener without repeatedly registering it.
    const keyboardShortcutsRef = useRef({
        handleNewChat,
        handleCancelEdit,
        editingMessage,
    });

    keyboardShortcutsRef.current = {
        handleNewChat,
        handleCancelEdit,
        editingMessage,
    };


    // Global keyboard shortcuts.
    useEffect(() => {
        function handleKeyboardShortcuts(
            event: KeyboardEvent
        ): void {
            const modifierPressed =
                event.ctrlKey || event.metaKey;

            // Ctrl/Cmd + Shift + O: Create a new conversation.
            if (
                modifierPressed &&
                event.shiftKey &&
                !event.altKey &&
                !event.repeat &&
                event.code === "KeyO"
            ) {
                event.preventDefault();
                event.stopPropagation();
                event.stopImmediatePropagation();

                void keyboardShortcutsRef.current.handleNewChat();

                return;
            }

            // Ctrl/Cmd + K: Focus conversation search.
            if (
                modifierPressed &&
                !event.shiftKey &&
                !event.altKey &&
                event.key.toLowerCase() === "k"
            ) {
                const searchInput =
                    document.querySelector<HTMLInputElement>(
                        'input[placeholder*="Search" i], input[type="search"]'
                    );

                if (searchInput) {
                    event.preventDefault();
                    event.stopPropagation();
                    searchInput.focus();
                }

                return;
            }

            // Escape: Cancel message editing.
            if (
                event.key === "Escape" &&
                keyboardShortcutsRef.current.editingMessage
            ) {
                event.preventDefault();

                keyboardShortcutsRef.current.handleCancelEdit();
            }
        }

        window.addEventListener(
            "keydown",
            handleKeyboardShortcuts,
            true
        );

        return () => {
            window.removeEventListener(
                "keydown",
                handleKeyboardShortcuts,
                true
            );
        };
    }, []);


    const hasActiveConversation = Boolean(activeConversationId);

    const activeConversation = conversations.find(
        (conversation) => conversation._id === activeConversationId
    );

    return (
        <MainLayout
            conversations={conversations}
            activeConversationId={activeConversationId}
            conversationsLoading={conversationsLoading}
            conversationsError={conversationsError}
            creatingConversation={creatingConversation}
            onNewChat={handleNewChat}
            onSelectConversation={handleSelectConversation}
            onRetryConversations={loadConversations}
            onRenameConversation={handleRenameConversation}
            onDeleteConversation={handleDeleteConversation}
        >
            <div className="shrink-0">
                <ChatHeader
                    conversationTitle={
                        activeConversation?.title ?? "New conversation"
                    }
                    onExportMarkdown={handleExportConversation}
                    onExportJson={handleExportConversationJson}
                    canExport={
                        hasActiveConversation &&
                        messages.length > 0 &&
                        !messagesLoading &&
                        !isSending
                    }
                />
            </div>

            <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
                {error && (
                    <div className="mx-auto mt-4 w-full max-w-3xl shrink-0 px-6">
                        <div className="rounded-lg border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-400">
                            {error}
                        </div>
                    </div>
                )}

                {!hasActiveConversation ? (
                    <div className="min-h-0 flex-1 overflow-y-auto">
                        <WelcomeScreen
                            onSelectPrompt={setSuggestedPrompt}
                        />
                    </div>
                ) : (
                    <div
                        ref={chatScrollRef}
                        onScroll={(event) => {
                            const container = event.currentTarget;

                            const distanceFromBottom =
                                container.scrollHeight -
                                container.scrollTop -
                                container.clientHeight;

                            shouldAutoScrollRef.current =
                                distanceFromBottom < 100;
                        }}
                        className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-y-contain px-6 py-8"
                    >
                        <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
                            {messagesLoading ? (
                                <div className="space-y-5 py-4">
                                    <div className="ml-auto h-12 w-2/3 animate-pulse rounded-2xl bg-white/[0.06]" />
                                    <div className="h-20 w-3/4 animate-pulse rounded-2xl bg-white/[0.06]" />
                                    <div className="ml-auto h-12 w-1/2 animate-pulse rounded-2xl bg-white/[0.06]" />
                                </div>
                            ) : messagesLoadError ? (
                                <div className="flex flex-1 items-center justify-center py-20 text-center">
                                    <div>
                                        <h2 className="text-lg font-medium text-zinc-300">
                                            Couldn't load this conversation
                                        </h2>

                                        <p className="mt-2 text-sm text-zinc-500">
                                            {messagesLoadError}
                                        </p>

                                        <button
                                            type="button"
                                            onClick={() => void handleRetryMessages()}
                                            className="mx-auto mt-4 inline-flex items-center gap-2 rounded-lg bg-violet-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-violet-500"
                                        >
                                            <RefreshCw size={14} />
                                            Retry
                                        </button>
                                    </div>
                                </div>
                            ) : messages.length === 0 ? (
                                <div className="flex flex-1 items-center justify-center py-20 text-center">
                                    <div>
                                        <h2 className="text-lg font-medium text-zinc-300">
                                            Start a conversation
                                        </h2>

                                        <p className="mt-2 text-sm text-zinc-500">
                                            Send a message to begin chatting with Sightline AI.
                                        </p>
                                    </div>
                                </div>
                            ) : (
                                messages.map((message, index) => {
                                    const isTemporaryAssistant =
                                        message._id.startsWith("temp-assistant-");

                                    const isTemporaryUser =
                                        message._id.startsWith("temp-user-");

                                    const isAssistant =
                                        message.role === "assistant";

                                    const isUser =
                                        message.role === "user";

                                    const isCopied =
                                        copiedMessageId === message._id;

                                    const isRegenerating =
                                        regeneratingMessageId === message._id;

                                    const isLatestAssistant =
                                        isAssistant &&
                                        index === messages.length - 1 &&
                                        !isTemporaryAssistant;

                                    const attachment = message.attachment;

                                    const localPreview =
                                        localImagePreviews[message._id];

                                    const imageSource = localPreview?.url;

                                    const imageFilename =
                                        attachment?.filename ||
                                        localPreview?.filename ||
                                        "Uploaded image";

                                    const isImageAttachment =
                                        Boolean(localPreview) ||
                                        Boolean(
                                            attachment &&
                                            attachment.mimeType.startsWith("image/")
                                        );

                                    const isDocumentAttachment =
                                        Boolean(
                                            attachment &&
                                            (
                                                attachment.mimeType === "application/pdf" ||
                                                attachment.mimeType ===
                                                    "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                                            )
                                        );

                                    return (
                                        <div
                                            key={message._id}
                                            className={`flex ${
                                                isUser
                                                    ? "justify-end"
                                                    : "justify-start"
                                            }`}
                                        >
                                            <div
                                                className={`group flex max-w-[85%] flex-col ${
                                                    isUser
                                                        ? "items-end"
                                                        : "items-start"
                                                }`}
                                            >
                                                {isUser && isImageAttachment && (
                                                    <div className="mb-2 w-full max-w-[360px] overflow-hidden rounded-2xl border border-white/[0.09] bg-[#18181b]">
                                                        {imageSource ? (
                                                            <img
                                                                src={imageSource}
                                                                alt={imageFilename}
                                                                className="block max-h-[360px] w-full object-contain"
                                                            />
                                                        ) : (
                                                            <div className="flex h-28 flex-col items-center justify-center gap-2 text-xs text-zinc-500">
                                                                <ImageOff size={20} />
                                                                Image preview unavailable on this device
                                                            </div>
                                                        )}

                                                        <div className="border-t border-white/[0.06] px-3 py-2">
                                                            <p
                                                                className="truncate text-xs text-zinc-400"
                                                                title={imageFilename}
                                                            >
                                                                {imageFilename}
                                                            </p>
                                                        </div>
                                                    </div>
                                                )}

                                                {isUser &&
                                                    isDocumentAttachment &&
                                                    attachment && (
                                                        <div className="mb-2 flex w-full min-w-[240px] max-w-[360px] items-center gap-3 rounded-xl border border-white/[0.09] bg-[#18181b] px-3 py-3">
                                                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-violet-500/10 text-violet-400">
                                                                <FileText size={21} />
                                                            </div>

                                                            <div className="min-w-0 flex-1">
                                                                <p
                                                                    className="truncate text-sm font-medium text-zinc-200"
                                                                    title={attachment.filename}
                                                                >
                                                                    {attachment.filename}
                                                                </p>

                                                                <p className="mt-0.5 text-xs text-zinc-500">
                                                                    {formatFileSize(
                                                                        attachment.size
                                                                    )}
                                                                    {" · "}
                                                                    {attachment.mimeType === "application/pdf"
                                                                        ? "PDF document"
                                                                        : "Word document"}
                                                                </p>
                                                            </div>

                                                            {!isTemporaryUser && (
                                                                <button
                                                                    type="button"
                                                                    onClick={() =>
                                                                        handleDownloadDocument(
                                                                            message
                                                                        )
                                                                    }
                                                                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-white/[0.08] hover:text-white"
                                                                    title="Download document"
                                                                    aria-label="Download document"
                                                                >
                                                                    <Download size={17} />
                                                                </button>
                                                            )}
                                                        </div>
                                                    )}

                                                <div
                                                    ref={(element) => {
                                                        if (element) {
                                                            messageContentRefs.current.set(
                                                                message._id,
                                                                element
                                                            );
                                                        } else {
                                                            messageContentRefs.current.delete(
                                                                message._id
                                                            );
                                                        }
                                                    }}
                                                    className={`rounded-2xl px-4 py-3 text-sm leading-7 ${
                                                        isUser
                                                            ? "bg-violet-600/20 text-zinc-100"
                                                            : "text-zinc-300"
                                                    }`}
                                                >
                                                    {isTemporaryAssistant ||
                                                    isRegenerating ? (
                                                        <div className="whitespace-pre-wrap break-words">
                                                            {message.content}

                                                            {isSending && (
                                                                <span className="ml-0.5 inline-block animate-pulse text-violet-400">
                                                                    ▍
                                                                </span>
                                                            )}
                                                        </div>
                                                    ) : (
                                                        <div className="prose prose-invert max-w-none break-words prose-pre:overflow-x-auto prose-pre:rounded-xl prose-pre:bg-[#18181b] prose-code:text-violet-300">
                                                            <ReactMarkdown remarkPlugins={[remarkGfm]}>
                                                                {message.content}
                                                            </ReactMarkdown>
                                                        </div>
                                                    )}
                                                </div>

                                                {isUser &&
                                                    !isTemporaryUser &&
                                                    !isSending && (
                                                        <div className="mt-1 flex items-center opacity-100">
                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    handleEditMessage(message)
                                                                }
                                                                className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs text-zinc-500 transition-colors hover:bg-white/[0.06] hover:text-zinc-200"
                                                                title="Edit message"
                                                                aria-label="Edit message"
                                                            >
                                                                <Pencil size={13} />
                                                                <span>Edit</span>
                                                            </button>
                                                        </div>
                                                    )}

                                                {isAssistant &&
                                                    !isTemporaryAssistant &&
                                                    message.content.trim() && (
                                                        <div className="mt-1 flex items-center opacity-100">
                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    handleCopyMessage(
                                                                        message._id
                                                                    )
                                                                }
                                                                className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs text-zinc-500 transition-colors hover:bg-white/[0.06] hover:text-zinc-200"
                                                                title="Copy response"
                                                                aria-label="Copy response"
                                                            >
                                                                {isCopied ? (
                                                                    <>
                                                                        <Check
                                                                            size={14}
                                                                            className="text-emerald-400"
                                                                        />
                                                                        <span className="text-emerald-400">
                                                                            Copied
                                                                        </span>
                                                                    </>
                                                                ) : (
                                                                    <>
                                                                        <Copy size={14} />
                                                                        <span>Copy</span>
                                                                    </>
                                                                )}
                                                            </button>

                                                            {isLatestAssistant &&
                                                                !isSending && (
                                                                    <button
                                                                        type="button"
                                                                        onClick={() =>
                                                                            handleRegenerateMessage(
                                                                                message
                                                                            )
                                                                        }
                                                                        className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs text-zinc-500 transition-colors hover:bg-white/[0.06] hover:text-zinc-200"
                                                                        title="Regenerate response"
                                                                        aria-label="Regenerate response"
                                                                    >
                                                                        <RefreshCw size={13} />
                                                                        <span>Regenerate</span>
                                                                    </button>
                                                                )}
                                                        </div>
                                                    )}
                                            </div>
                                        </div>
                                    );
                                })
                            )}
                        </div>
                    </div>
                )}

                <div className="shrink-0">
                    <ChatInput
                        onSend={handleSubmitMessage}
                        onSendImage={handleSendImage}
                        onSendDocument={handleSendDocument}
                        onStop={handleStopGeneration}
                        isLoading={isSending || messagesLoading}
                        editingMessage={editingMessage}
                        onCancelEdit={handleCancelEdit}
                        suggestedPrompt={suggestedPrompt}
                        onPromptApplied={handlePromptApplied}
                    />
                </div>

                <footer className="shrink-0 pb-5 text-center text-[11px] text-zinc-700">
                    Sightline AI · Built for intelligent conversations
                </footer>
            </div>
        </MainLayout>
    );
}

export default Dashboard;