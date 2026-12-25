export type ChatIntent = "general" | "memory" | "conversation";
interface IntentClassificationResult {
    intent: ChatIntent;
    failed: boolean;
}
export declare function classifyChatIntent(userQuery: string): Promise<IntentClassificationResult>;
export {};
//# sourceMappingURL=intent.service.d.ts.map