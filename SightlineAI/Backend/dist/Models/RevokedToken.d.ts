interface IRevokedToken {
    jti: string;
    expiresAt: Date;
}
export declare const RevokedToken: import("mongoose").Model<IRevokedToken, {}, {}, {}, import("mongoose").Document<unknown, {}, IRevokedToken, {}, import("mongoose").DefaultSchemaOptions> & IRevokedToken & {
    _id: import("mongoose").Types.ObjectId;
} & {
    __v: number;
} & {
    id: string;
}, any, IRevokedToken & {
    _id: import("mongoose").Types.ObjectId;
} & {
    __v: number;
}>;
export {};
//# sourceMappingURL=RevokedToken.d.ts.map