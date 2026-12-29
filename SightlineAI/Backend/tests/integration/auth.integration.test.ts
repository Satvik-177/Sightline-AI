
import { describe, it, expect } from "vitest";
import request from "supertest";

import app from "../../src/app.js";

describe("Authentication API Integration Tests", () => {
    let accessToken = "";
    let userId = "";
    const email = `integration-${Date.now()}@example.com`;
    const password = "IntegrationTest@123";

    describe("Signup", () => {
        it("should register a new user and return an authentication token", async () => {
            const response = await request(app)
                .post("/api/auth/signup")
                .send({
                    name: "Integration Test User",
                    email,
                    password,
                });

            expect(response.status).toBe(201);
            expect(response.body.success).toBe(true);
            expect(response.body.data).toHaveProperty("user");
            expect(response.body.data).toHaveProperty("token");

            userId = response.body.data.user;
            accessToken = response.body.data.token;

            expect(userId).toBeTruthy();
            expect(accessToken).toBeTruthy();
        });

        it("should reject duplicate registration", async () => {
            const response = await request(app)
                .post("/api/auth/signup")
                .send({
                    name: "Integration Test User",
                    email,
                    password,
                });

            expect(response.status).toBe(409);
            expect(response.body.success).toBe(false);
        });
    });

    describe("Login", () => {
        it("should login with valid credentials", async () => {
            const response = await request(app)
                .post("/api/auth/login")
                .send({
                    email,
                    password,
                });

            expect(response.status).toBe(200);
            expect(response.body.success).toBe(true);
            expect(response.body.data).toHaveProperty("token");
            expect(response.body.data.user).toBe(userId);

            accessToken = response.body.data.token;
        });

        it("should reject invalid credentials", async () => {
            const response = await request(app)
                .post("/api/auth/login")
                .send({
                    email,
                    password: "WrongPassword@123",
                });

            expect(response.status).toBe(401);
            expect(response.body.success).toBe(false);
        });
    });

    describe("Protected Authentication Routes", () => {
        it("should return the authenticated user's profile", async () => {
            const response = await request(app)
                .get("/api/auth/getMe")
                .set("Authorization", `Bearer ${accessToken}`);

            expect(response.status).toBe(200);
            expect(response.body.success).toBe(true);
            expect(response.body.data.id).toBe(userId);
            expect(response.body.data.email).toBe(email);
        });

        it("should reject requests without an authentication token", async () => {
            const response = await request(app)
                .get("/api/auth/getMe");

            expect(response.status).toBe(401);
            expect(response.body.success).toBe(false);
        });
    });

    describe("Logout", () => {
        it("should logout successfully and revoke the authentication token", async () => {
            const response = await request(app)
                .post("/api/auth/logout")
                .set("Authorization", `Bearer ${accessToken}`);

            expect(response.status).toBe(200);
            expect(response.body.success).toBe(true);
        });

        it("should reject the revoked token after logout", async () => {
            const response = await request(app)
                .get("/api/auth/getMe")
                .set("Authorization", `Bearer ${accessToken}`);

            expect(response.status).toBe(401);
            expect(response.body.success).toBe(false);
            expect(response.body.message).toBe("Token has been revoked");
        });
    });
});
