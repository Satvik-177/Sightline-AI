
import { beforeAll, describe, expect, it } from "vitest";
import request from "supertest";

import app from "../../src/app.js";

describe("Conversation API Integration Tests", () => {
    let userAToken = "";
    let userBToken = "";

    let userAConversationId = "";
    let userBConversationId = "";

    const uniqueId = `${Date.now()}-${Math.random().toString(36).slice(2)}`;

    beforeAll(async () => {
        // Register first user.
        const userAResponse = await request(app)
            .post("/api/auth/signup")
            .send({
                name: "Conversation User A",
                email: `conversation-a-${uniqueId}@example.com`,
                password: "IntegrationTest@123",
            });

        expect(userAResponse.status).toBe(201);
        userAToken = userAResponse.body.data.token;

        // Register second user.
        const userBResponse = await request(app)
            .post("/api/auth/signup")
            .send({
                name: "Conversation User B",
                email: `conversation-b-${uniqueId}@example.com`,
                password: "IntegrationTest@123",
            });

        expect(userBResponse.status).toBe(201);
        userBToken = userBResponse.body.data.token;
    });

    describe("Create Conversation", () => {
        it("should create a conversation with the default title", async () => {
            const response = await request(app)
                .post("/api/conversations")
                .set("Authorization", `Bearer ${userAToken}`)
                .send({});

            expect(response.status).toBe(201);
            expect(response.body.success).toBe(true);
            expect(response.body.data).toHaveProperty("_id");
            expect(response.body.data.title).toBe("New Conversation");

            userAConversationId = response.body.data._id;
        });
    });

    describe("Get User Conversations", () => {
        it("should return only conversations belonging to the authenticated user", async () => {
            // Create a conversation for user B.
            const userBCreateResponse = await request(app)
                .post("/api/conversations")
                .set("Authorization", `Bearer ${userBToken}`)
                .send({});

            expect(userBCreateResponse.status).toBe(201);

            userBConversationId = userBCreateResponse.body.data._id;

            // Fetch conversations for user A.
            const response = await request(app)
                .get("/api/conversations")
                .set("Authorization", `Bearer ${userAToken}`);

            expect(response.status).toBe(200);
            expect(response.body.success).toBe(true);
            expect(Array.isArray(response.body.data)).toBe(true);

            const conversationIds = response.body.data.map(
                (conversation: { _id: string }) => conversation._id
            );

            expect(conversationIds).toContain(userAConversationId);
            expect(conversationIds).not.toContain(userBConversationId);
        });
    });

    describe("Rename Conversation", () => {
        it("should rename an owned conversation", async () => {
            const response = await request(app)
                .patch(`/api/conversations/${userAConversationId}`)
                .set("Authorization", `Bearer ${userAToken}`)
                .send({
                    title: "  Integration Test Conversation  ",
                });

            expect(response.status).toBe(200);
            expect(response.body.success).toBe(true);
            expect(response.body.data.title).toBe(
                "Integration Test Conversation"
            );
        });
    });

    describe("Get Conversation Messages", () => {
        it("should return an empty message list for a new conversation", async () => {
            const response = await request(app)
                .get(`/api/conversations/${userAConversationId}/messages`)
                .set("Authorization", `Bearer ${userAToken}`);

            expect(response.status).toBe(200);
            expect(response.body.success).toBe(true);
            expect(Array.isArray(response.body.data)).toBe(true);
            expect(response.body.data).toHaveLength(0);
        });

        it("should reject access to another user's conversation messages", async () => {
            const response = await request(app)
                .get(`/api/conversations/${userBConversationId}/messages`)
                .set("Authorization", `Bearer ${userAToken}`);

            expect(response.status).toBe(404);
            expect(response.body.success).toBe(false);
            expect(response.body.message).toBe("Conversation not found");
        });
    });

    describe("Conversation Ownership", () => {
        it("should reject renaming another user's conversation", async () => {
            const response = await request(app)
                .patch(`/api/conversations/${userBConversationId}`)
                .set("Authorization", `Bearer ${userAToken}`)
                .send({
                    title: "Unauthorized Rename",
                });

            expect(response.status).toBe(404);
            expect(response.body.success).toBe(false);
            expect(response.body.message).toBe("Conversation not found");
        });

        it("should reject deleting another user's conversation", async () => {
            const response = await request(app)
                .delete(`/api/conversations/${userBConversationId}`)
                .set("Authorization", `Bearer ${userAToken}`);

            expect(response.status).toBe(404);
            expect(response.body.success).toBe(false);
            expect(response.body.message).toBe("Conversation not found");
        });
    });

    describe("Delete Conversation", () => {
        it("should delete an owned conversation successfully", async () => {
            const response = await request(app)
                .delete(`/api/conversations/${userAConversationId}`)
                .set("Authorization", `Bearer ${userAToken}`);

            expect(response.status).toBe(200);
            expect(response.body.success).toBe(true);
            expect(response.body.message).toBe(
                "Conversation deleted successfully"
            );

            // Verify that the deleted conversation is no longer accessible.
            const verificationResponse = await request(app)
                .get(`/api/conversations/${userAConversationId}/messages`)
                .set("Authorization", `Bearer ${userAToken}`);

            expect(verificationResponse.status).toBe(404);
        });
    });
});
