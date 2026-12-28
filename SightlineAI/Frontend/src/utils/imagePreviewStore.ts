// Stores a copy of uploaded images in the browser (IndexedDB), keyed by
// message ID, so image previews survive page refreshes without needing
// any backend support.

const DATABASE_NAME = "sightline-image-previews";
const STORE_NAME = "images";
const DATABASE_VERSION = 1;

export interface StoredImagePreview {
    id: string;
    blob: Blob;
    filename: string;
}

function openDatabase(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
        if (typeof indexedDB === "undefined") {
            reject(new Error("IndexedDB is not available."));
            return;
        }

        const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);

        request.onupgradeneeded = () => {
            const database = request.result;

            if (!database.objectStoreNames.contains(STORE_NAME)) {
                database.createObjectStore(STORE_NAME, { keyPath: "id" });
            }
        };

        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

// Save an uploaded image. Failures are ignored on purpose: the preview
// is a convenience and must never break sending a message.
export async function saveImagePreview(
    messageId: string,
    blob: Blob,
    filename: string
): Promise<void> {
    try {
        const database = await openDatabase();

        await new Promise<void>((resolve, reject) => {
            const transaction = database.transaction(
                STORE_NAME,
                "readwrite"
            );

            const record: StoredImagePreview = {
                id: messageId,
                blob,
                filename,
            };

            transaction.objectStore(STORE_NAME).put(record);

            transaction.oncomplete = () => {
                database.close();
                resolve();
            };

            transaction.onerror = () => {
                database.close();
                reject(transaction.error);
            };
        });
    } catch (error) {
        console.error("Unable to save image preview:", error);
    }
}

// Load a stored image, or null when nothing is stored for this message.
export async function loadImagePreview(
    messageId: string
): Promise<StoredImagePreview | null> {
    try {
        const database = await openDatabase();

        return await new Promise<StoredImagePreview | null>(
            (resolve, reject) => {
                const transaction = database.transaction(
                    STORE_NAME,
                    "readonly"
                );

                const request = transaction
                    .objectStore(STORE_NAME)
                    .get(messageId);

                request.onsuccess = () => {
                    database.close();

                    resolve(
                        (request.result as StoredImagePreview | undefined) ??
                            null
                    );
                };

                request.onerror = () => {
                    database.close();
                    reject(request.error);
                };
            }
        );
    } catch (error) {
        console.error("Unable to load image preview:", error);
        return null;
    }
}