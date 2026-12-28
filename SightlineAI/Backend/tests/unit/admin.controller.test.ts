import { describe, it, expect, vi } from "vitest";
import type { Request, Response } from "express";

import { adminDashboard } from "../../src/controllers/admin.controller.js";

describe("Admin Controller", () => {

    it("should return HTTP 200 status", () => {
        const statusMock = vi.fn().mockReturnThis();
        const jsonMock = vi.fn();

        const req = {} as Request;

        const res = {
            status: statusMock,
            json: jsonMock
        } as unknown as Response;

        adminDashboard(req, res);

        expect(statusMock).toHaveBeenCalledWith(200);
    });

    it("should return the correct dashboard response", () => {
        const statusMock = vi.fn().mockReturnThis();
        const jsonMock = vi.fn();

        const req = {} as Request;

        const res = {
            status: statusMock,
            json: jsonMock
        } as unknown as Response;

        adminDashboard(req, res);

        expect(jsonMock).toHaveBeenCalledWith({
            success: true,
            message: "Welcome to the admin dashboard"
        });
    });

});
