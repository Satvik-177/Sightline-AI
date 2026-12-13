import { Schema, model } from "mongoose";
const revokedTokenSchema = new Schema({
    jti: {
        type: String,
        required: true,
        unique: true,
    },
    expiresAt: {
        type: Date,
        required: true,
        index: { expires: 0 },
    },
}, { timestamps: true });
export const RevokedToken = model("RevokedToken", revokedTokenSchema);
//# sourceMappingURL=RevokedToken.js.map