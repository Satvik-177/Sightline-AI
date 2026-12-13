import { Redis } from "ioredis";
export declare const queueRedis: Redis<"legacy">;
export declare function connectQueueRedis(): Promise<void>;
export declare function disconnectQueueRedis(): Promise<void>;
//# sourceMappingURL=queueRedis.d.ts.map