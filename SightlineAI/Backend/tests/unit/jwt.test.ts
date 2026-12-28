
import { describe, it, expect } from "vitest";
import jwt from "jsonwebtoken";

import { generateToken } from "../../src/utils/jwt.js";
import { env } from "../../src/config/env.js";

describe("JWT Utility", () => {

    it("should generate a valid JWT token", () => {
        const token = generateToken("user-123");

        expect(token).toBeTypeOf("string");
        expect(token.split(".")).toHaveLength(3);
    });

    it("should contain the correct user ID in token payload", () => {
        const token = generateToken("user-123");

        const decoded = jwt.verify(token, env.JWT_SECRET);

        expect(decoded).toHaveProperty("sub", "user-123");
    });

    it("should contain a unique token ID (jti)", () => {
        const firstToken = generateToken("user-123");
        const secondToken = generateToken("user-123");

        const firstDecoded = jwt.verify(firstToken, env.JWT_SECRET);
        const secondDecoded = jwt.verify(secondToken, env.JWT_SECRET);

        if (
            typeof firstDecoded === "string" ||
            typeof secondDecoded === "string"
        ) {
            throw new Error("Unexpected JWT payload format");
        }

        expect(firstDecoded.jti).toBeDefined();
        expect(secondDecoded.jti).toBeDefined();
        expect(firstDecoded.jti).not.toBe(secondDecoded.jti);
    });

    it("should expire the token after one day", () => {
        const token = generateToken("user-123");

        const decoded = jwt.verify(token, env.JWT_SECRET);

        if (typeof decoded === "string") {
            throw new Error("Unexpected JWT payload format");
        }

        expect(decoded.exp! - decoded.iat!).toBe(86400);
    });

});
