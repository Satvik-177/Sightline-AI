export declare function registerUser(name: string, email: string, password: string): Promise<{
    id: import("mongoose").Types.ObjectId;
    name: string;
    email: string;
}>;
export declare function loginUser(email: string, password: string): Promise<{
    user: import("mongoose").Types.ObjectId;
    name: string;
    email: string;
    token: string;
}>;
export declare function getCurrentUser(userId: string): Promise<{
    id: string;
    name: string;
    email: string;
}>;
export declare function revokeToken(tokenId: string, expiresAt: Date): Promise<void>;
//# sourceMappingURL=auth.service.d.ts.map