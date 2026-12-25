import { Worker } from "bullmq";
import type { EmbeddingJobData } from "../queues/embedding.queue.js";
export declare function isEmbeddingWorkerRunning(): boolean;
export declare function startEmbeddingWorker(): Worker<EmbeddingJobData>;
//# sourceMappingURL=embedding.worker.d.ts.map