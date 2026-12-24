
import { RevokedToken } from "../Models/RevokedToken.js";
import { User } from "../Models/User.js";
import { AppError } from "../utils/AppError.js";
import { generateToken } from "../utils/jwt.js";
import {
    comparePassword,
    hashedPassword
} from "../utils/password.js";

// Register a new user and generate JWT.
export async function registerUser(
    name: string,
    email: string,
    password: string
) {
    const normalizedEmail = email.trim().toLowerCase();

    const existingUser = await User.findOne({
        email: normalizedEmail
    });

    if (existingUser) {
        throw new AppError("User already registered", 409);
    }

    const passwordHash = await hashedPassword(password);

    const user = await User.create({
        name: name.trim(),
        email: normalizedEmail,
        passwordHash
    });

    // Generate authentication token immediately after signup.
    const token = generateToken(user._id.toString());

    return {
        user: user._id.toString(),
        name: user.name,
        email: user.email,
        token
    };
}

// Login an existing user.
export async function loginUser(
    email: string,
    password: string
) {
    const normalizedEmail = email.trim().toLowerCase();

    const user = await User.findOne({
        email: normalizedEmail
    }).select("+passwordHash");

    if (!user) {
        throw new AppError("Invalid email or password", 401);
    }

    const isPasswordValid = await comparePassword(
        password,
        user.passwordHash
    );

    if (!isPasswordValid) {
        throw new AppError("Invalid email or password", 401);
    }

    const token = generateToken(user._id.toString());

    return {
        user: user._id.toString(),
        name: user.name,
        email: user.email,
        token
    };
}

// Fetch current user profile.
export async function getCurrentUser(userId: string) {
    const user = await User.findById(userId);

    if (!user) {
        throw new AppError("User not found", 404);
    }

    return {
        id: user._id.toString(),
        name: user.name,
        email: user.email
    };
}

// Revoke JWT token during logout.
export async function revokeToken(
    tokenId: string,
    expiresAt: Date
): Promise<void> {
    await RevokedToken.create({
        jti: tokenId,
        expiresAt
    });
}
