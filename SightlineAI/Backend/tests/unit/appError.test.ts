import { describe, it, expect } from "vitest";

import { AppError } from "../../src/utils/AppError.js";

describe("AppError Utility", () => {

    it("should create an error with the correct message", () => {
        const error = new AppError("User not found", 404);

        expect(error.message).toBe("User not found");
    });

    it("should store the correct HTTP status code", () => {
        const error = new AppError("User not found", 404);

        expect(error.statusCode).toBe(404);
    });

    it("should set status as fail for 4xx errors", () => {
        const error = new AppError("Unauthorized", 401);

        expect(error.status).toBe("fail");
    });

    it("should set status as error for 5xx errors", () => {
        const error = new AppError("Internal server error", 500);

        expect(error.status).toBe("error");
    });

    it("should mark the error as operational", () => {
        const error = new AppError("Bad request", 400);

        expect(error.isOperartional).toBe(true);
    });

    it("should be an instance of the built-in Error class", () => {
        const error = new AppError("Something went wrong", 500);

        expect(error).toBeInstanceOf(Error);
        expect(error).toBeInstanceOf(AppError);
    });

});
