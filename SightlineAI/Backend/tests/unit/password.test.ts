
import { describe, it, expect } from "vitest";

import {
    hashedPassword,
    comparePassword
} from "../../src/utils/password.js";

describe("Password Utility", () => {

    it("should hash a plain password", async () => {
        const password = "SecurePassword123!";

        const hashed = await hashedPassword(password);

        expect(hashed).toBeTypeOf("string");
        expect(hashed).not.toBe(password);
    });

    it("should generate different hashes for the same password", async () => {
        const password = "SecurePassword123!";

        const firstHash = await hashedPassword(password);
        const secondHash = await hashedPassword(password);

        expect(firstHash).not.toBe(secondHash);
    });

    it("should return true for the correct password", async () => {
        const password = "SecurePassword123!";

        const hashed = await hashedPassword(password);

        const result = await comparePassword(password, hashed);

        expect(result).toBe(true);
    });

    it("should return false for an incorrect password", async () => {
        const password = "SecurePassword123!";
        const wrongPassword = "WrongPassword123!";

        const hashed = await hashedPassword(password);

        const result = await comparePassword(wrongPassword, hashed);

        expect(result).toBe(false);
    });

});
