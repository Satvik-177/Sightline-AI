import { Schema, model } from "mongoose";
const userSchema = new Schema(//For MongoDB database
{
    name: {
        type: String,
        required: true,
        trim: true,
    },
    email: {
        type: String,
        required: true,
        unique: true,
        lowercase: true,
        trim: true,
    },
    passwordHash: {
        type: String,
        required: true,
        select: false,
    },
    role: {
        type: String,
        enum: ["user", "admin"],
        default: "user",
    },
}, {
    timestamps: true,
});
export const User = model("User", userSchema);
//# sourceMappingURL=User.js.map