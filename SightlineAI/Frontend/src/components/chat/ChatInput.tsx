
import { useEffect, useRef, useState } from "react";
import {
    ArrowUp,
    FileText,
    Plus,
    Square,
    X,
} from "lucide-react";

interface EditingMessage {
    _id: string;
    content: string;
}

interface ChatInputProps {
    onSend: (message: string) => Promise<void>;
    onSendImage: (image: File, question: string) => Promise<void>;
    onSendDocument: (document: File, question: string) => Promise<void>;
    onStop: () => void;
    isLoading: boolean;
    editingMessage: EditingMessage | null;
    onCancelEdit: () => void;
    suggestedPrompt: string;
    onPromptApplied: () => void;
}

const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const MAX_DOCUMENT_SIZE = 10 * 1024 * 1024;

const ALLOWED_IMAGE_TYPES = [
    "image/jpeg",
    "image/png",
    "image/webp",
];

const ALLOWED_DOCUMENT_TYPES = [
    "application/pdf",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
];

function ChatInput({
    onSend,
    onSendImage,
    onSendDocument,
    onStop,
    isLoading,
    editingMessage,
    onCancelEdit,
    suggestedPrompt,
    onPromptApplied,
}: ChatInputProps) {
    const [message, setMessage] = useState("");
    const [isSubmitting, setIsSubmitting] = useState(false);

    const [selectedImage, setSelectedImage] = useState<File | null>(null);
    const [selectedDocument, setSelectedDocument] = useState<File | null>(null);

    const [imagePreview, setImagePreview] = useState<string | null>(null);
    const [attachmentError, setAttachmentError] = useState("");
    const [isDragging, setIsDragging] = useState(false);

    const fileInputRef = useRef<HTMLInputElement>(null);
    const dragCounterRef = useRef(0);

    const isGenerating = isLoading || isSubmitting;
    const isEditing = Boolean(editingMessage);

    const selectedAttachment = selectedImage || selectedDocument;

    useEffect(() => {
        setMessage(editingMessage?.content ?? "");
    }, [editingMessage?._id, editingMessage?.content]);

    // Populate the composer when a landing-page suggestion is selected.
    useEffect(() => {
        if (!suggestedPrompt) {
            return;
        }

        if (isEditing || isGenerating) {
            onPromptApplied();
            return;
        }

        setMessage(suggestedPrompt);
        setAttachmentError("");
        onPromptApplied();
    }, [
        suggestedPrompt,
        isEditing,
        isGenerating,
        onPromptApplied,
    ]);

    // Generate a preview URL only for image attachments.
    useEffect(() => {
        if (!selectedImage) {
            setImagePreview(null);
            return;
        }

        const previewUrl = URL.createObjectURL(selectedImage);

        setImagePreview(previewUrl);

        return () => {
            URL.revokeObjectURL(previewUrl);
        };
    }, [selectedImage]);

    // Validate and select an image or document.
    function handleSelectFile(file?: File): void {
        if (!file) {
            return;
        }

        setAttachmentError("");

        if (ALLOWED_IMAGE_TYPES.includes(file.type)) {
            if (file.size > MAX_IMAGE_SIZE) {
                setAttachmentError("Image size must not exceed 5 MB.");
                return;
            }

            setSelectedDocument(null);
            setSelectedImage(file);
            return;
        }

        if (ALLOWED_DOCUMENT_TYPES.includes(file.type)) {
            if (file.size > MAX_DOCUMENT_SIZE) {
                setAttachmentError("Document size must not exceed 10 MB.");
                return;
            }

            setSelectedImage(null);
            setSelectedDocument(file);
            return;
        }

        setAttachmentError(
            "Only JPEG, PNG, WebP images and PDF or DOCX documents are supported."
        );
    }

    // Remove the currently selected attachment.
    function handleRemoveAttachment(): void {
        setSelectedImage(null);
        setSelectedDocument(null);
        setAttachmentError("");

        if (fileInputRef.current) {
            fileInputRef.current.value = "";
        }
    }

    function handleDragEnter(
        event: React.DragEvent<HTMLFormElement>
    ): void {
        event.preventDefault();

        if (
            isGenerating ||
            isEditing ||
            !Array.from(event.dataTransfer.types).includes("Files")
        ) {
            return;
        }

        dragCounterRef.current += 1;
        setIsDragging(true);
    }

    function handleDragOver(
        event: React.DragEvent<HTMLFormElement>
    ): void {
        event.preventDefault();

        if (isGenerating || isEditing) {
            return;
        }

        if (Array.from(event.dataTransfer.types).includes("Files")) {
            event.dataTransfer.dropEffect = "copy";
        }
    }

    function handleDragLeave(
        event: React.DragEvent<HTMLFormElement>
    ): void {
        event.preventDefault();

        if (isGenerating || isEditing) {
            return;
        }

        dragCounterRef.current -= 1;

        if (dragCounterRef.current <= 0) {
            dragCounterRef.current = 0;
            setIsDragging(false);
        }
    }

    function handleDrop(
        event: React.DragEvent<HTMLFormElement>
    ): void {
        event.preventDefault();

        dragCounterRef.current = 0;
        setIsDragging(false);

        if (isGenerating || isEditing) {
            return;
        }

        const droppedFiles = Array.from(event.dataTransfer.files);

        if (droppedFiles.length === 0) {
            return;
        }

        if (droppedFiles.length > 1) {
            setAttachmentError("Please attach one file at a time.");
            return;
        }

        handleSelectFile(droppedFiles[0]);
    }

    async function handleSend(): Promise<void> {
        const trimmedMessage = message.trim();

        if ((!trimmedMessage && !selectedAttachment) || isGenerating) {
            return;
        }

        if (selectedAttachment && !trimmedMessage) {
            setAttachmentError(
                selectedImage
                    ? "Please enter a question about the image."
                    : "Please enter a question about the document."
            );
            return;
        }

        setAttachmentError("");
        setMessage("");
        setIsSubmitting(true);

        const imageToSend = selectedImage;
        const documentToSend = selectedDocument;

        try {
            if (imageToSend) {
                await onSendImage(imageToSend, trimmedMessage);
                handleRemoveAttachment();
            } else if (documentToSend) {
                await onSendDocument(documentToSend, trimmedMessage);
                handleRemoveAttachment();
            } else {
                await onSend(trimmedMessage);
            }
        } catch (error) {
            // Restore the question and keep the attachment selected
            // so the user can retry after an upload failure.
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
                    onDragEnter={handleDragEnter}
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    onDrop={handleDrop}
                    className={`relative rounded-2xl border bg-[#18181b] px-4 py-3 shadow-xl transition ${
                        isDragging
                            ? "border-violet-400 bg-violet-500/[0.06]"
                            : "border-white/10 focus-within:border-violet-400/40"
                    }`}
                >
                    {isDragging && (
                        <div className="pointer-events-none absolute inset-2 z-10 flex items-center justify-center rounded-xl border-2 border-dashed border-violet-400 bg-[#18181b]/95">
                            <div className="text-center">
                                <Plus
                                    size={28}
                                    className="mx-auto mb-2 text-violet-400"
                                />

                                <p className="text-sm font-medium text-white">
                                    Drop your file here
                                </p>

                                <p className="mt-1 text-xs text-zinc-400">
                                    Images, PDF or DOCX documents
                                </p>
                            </div>
                        </div>
                    )}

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

                    {imagePreview && selectedImage && (
                        <div className="mb-3 flex items-start gap-3">
                            <div className="relative h-24 w-24 overflow-hidden rounded-xl border border-white/10 bg-black/30">
                                <img
                                    src={imagePreview}
                                    alt="Selected image preview"
                                    className="h-full w-full object-cover"
                                />

                                <button
                                    type="button"
                                    onClick={handleRemoveAttachment}
                                    disabled={isGenerating}
                                    className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-black/75 text-white transition hover:bg-red-600 disabled:opacity-40"
                                    title="Remove image"
                                    aria-label="Remove image"
                                >
                                    <X size={13} />
                                </button>
                            </div>

                            <div className="min-w-0 pt-1">
                                <p className="max-w-52 truncate text-xs text-zinc-300">
                                    {selectedImage.name}
                                </p>

                                <p className="mt-1 text-[11px] text-zinc-500">
                                    {(selectedImage.size / (1024 * 1024)).toFixed(2)} MB
                                </p>
                            </div>
                        </div>
                    )}

                    {selectedDocument && (
                        <div className="mb-3 flex max-w-md items-center gap-3 rounded-xl border border-white/[0.09] bg-white/[0.03] px-3 py-3">
                            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-violet-500/10 text-violet-400">
                                <FileText size={22} />
                            </div>

                            <div className="min-w-0 flex-1">
                                <p
                                    className="truncate text-sm font-medium text-zinc-200"
                                    title={selectedDocument.name}
                                >
                                    {selectedDocument.name}
                                </p>

                                <p className="mt-1 text-[11px] text-zinc-500">
                                    {selectedDocument.type === "application/pdf"
                                        ? "PDF document"
                                        : "Word document"}
                                    {" · "}
                                    {(selectedDocument.size / (1024 * 1024)).toFixed(2)} MB
                                </p>
                            </div>

                            <button
                                type="button"
                                onClick={handleRemoveAttachment}
                                disabled={isGenerating}
                                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-zinc-400 transition hover:bg-white/[0.08] hover:text-red-400 disabled:opacity-40"
                                title="Remove document"
                                aria-label="Remove document"
                            >
                                <X size={16} />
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
                        placeholder={
                            selectedImage
                                ? "Ask something about this image..."
                                : selectedDocument
                                    ? "Ask something about this document..."
                                    : "Message Sightline AI..."
                        }
                        rows={1}
                        disabled={isGenerating}
                        className="max-h-40 min-h-[28px] w-full resize-none bg-transparent py-1 text-sm leading-6 text-white outline-none placeholder:text-zinc-500 disabled:opacity-50"
                    />

                    {attachmentError && (
                        <p className="mt-2 text-xs text-red-400">
                            {attachmentError}
                        </p>
                    )}

                    <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/jpeg,image/png,image/webp,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,.pdf,.docx"
                        className="hidden"
                        disabled={isGenerating || isEditing}
                        onChange={(event) => {
                            handleSelectFile(event.target.files?.[0]);
                            event.currentTarget.value = "";
                        }}
                    />

                    <div className="mt-2 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                onClick={() => fileInputRef.current?.click()}
                                disabled={isGenerating || isEditing}
                                className="flex h-8 w-8 items-center justify-center rounded-full text-zinc-400 transition hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
                                title="Attach an image or document"
                                aria-label="Attach an image or document"
                            >
                                <Plus size={19} />
                            </button>

                            <span className="text-[11px] text-zinc-600">
                                {isEditing
                                    ? ""
                                    : "Attach image (5 MB), PDF or DOCX (10 MB) · Drag and drop supported"}
                            </span>
                        </div>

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
                                disabled={!message.trim() && !selectedAttachment}
                                className="flex h-9 w-9 items-center justify-center rounded-full bg-violet-600 text-white transition hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-40"
                                title={
                                    isEditing
                                        ? "Save and resend"
                                        : selectedImage
                                            ? "Send image"
                                            : selectedDocument
                                                ? "Send document"
                                                : "Send message"
                                }
                                aria-label="Send message"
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
