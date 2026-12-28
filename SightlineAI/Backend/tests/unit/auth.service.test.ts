
import {
    beforeEach,
    describe,
    expect,
    it,
    vi
} from "vitest";

const {
    userFindOneMock,
    userCreateMock,
    userFindByIdMock,
    revokedTokenCreateMock,
    generateTokenMock,
    hashedPasswordMock,
    comparePasswordMock
} = vi.hoisted(() => ({
    userFindOneMock: vi.fn(),
    userCreateMock: vi.fn(),
    userFindByIdMock: vi.fn(),
    revokedTokenCreateMock: vi.fn(),
    generateTokenMock: vi.fn(),
    hashedPasswordMock: vi.fn(),
    comparePasswordMock: vi.fn()
}));

vi.mock("../../src/Models/User.js", () => ({
    User: {
        findOne: userFindOneMock,
        create: userCreateMock,
        findById: userFindByIdMock
    }
}));

vi.mock("../../src/Models/RevokedToken.js", () => ({
    RevokedToken: {
        create: revokedTokenCreateMock
    }
}));

vi.mock("../../src/utils/jwt.js", () => ({
    generateToken: generateTokenMock
}));

vi.mock("../../src/utils/password.js", () => ({
    hashedPassword: hashedPasswordMock,
    comparePassword: comparePasswordMock
}));

import {
    registerUser,
    loginUser,
    getCurrentUser,
    revokeToken
} from "../../src/services/auth.service.js";


describe("Authentication Service", () => {

    beforeEach(() => {
        vi.clearAllMocks();

        userFindOneMock.mockResolvedValue(null);

        userCreateMock.mockResolvedValue({
            _id: {
                toString: () => "user-123"
            },
            name: "Satvik",
            email: "satvik@example.com"
        });

        hashedPasswordMock.mockResolvedValue("hashed-password");

        comparePasswordMock.mockResolvedValue(true);

        generateTokenMock.mockReturnValue("mock-jwt-token");

        revokedTokenCreateMock.mockResolvedValue({
            jti: "token-123"
        });
    });


    describe("registerUser", () => {

        it("should register a new user successfully", async () => {
            const result = await registerUser(
                "Satvik",
                "satvik@example.com",
                "Password123!"
            );

            expect(userFindOneMock).toHaveBeenCalledWith({
                email: "satvik@example.com"
            });

            expect(hashedPasswordMock).toHaveBeenCalledWith(
                "Password123!"
            );

            expect(userCreateMock).toHaveBeenCalledWith({
                name: "Satvik",
                email: "satvik@example.com",
                passwordHash: "hashed-password"
            });

            expect(generateTokenMock).toHaveBeenCalledWith("user-123");

            expect(result).toEqual({
                user: "user-123",
                name: "Satvik",
                email: "satvik@example.com",
                token: "mock-jwt-token"
            });
        });


        it("should normalize name and email before registration", async () => {
            await registerUser(
                "  Satvik Anand  ",
                "  SATVIK@EXAMPLE.COM  ",
                "Password123!"
            );

            expect(userFindOneMock).toHaveBeenCalledWith({
                email: "satvik@example.com"
            });

            expect(userCreateMock).toHaveBeenCalledWith({
                name: "Satvik Anand",
                email: "satvik@example.com",
                passwordHash: "hashed-password"
            });
        });


        it("should reject registration when the email already exists", async () => {
            userFindOneMock.mockResolvedValue({
                email: "satvik@example.com"
            });

            await expect(
                registerUser(
                    "Satvik",
                    "satvik@example.com",
                    "Password123!"
                )
            ).rejects.toThrow("User already registered");

            expect(hashedPasswordMock).not.toHaveBeenCalled();
            expect(userCreateMock).not.toHaveBeenCalled();
            expect(generateTokenMock).not.toHaveBeenCalled();
        });

    });


    describe("loginUser", () => {

        it("should login an existing user successfully", async () => {
            const user = {
                _id: {
                    toString: () => "user-123"
                },
                name: "Satvik",
                email: "satvik@example.com",
                passwordHash: "hashed-password"
            };

            const selectMock = vi.fn().mockResolvedValue(user);

            userFindOneMock.mockReturnValue({
                select: selectMock
            });

            const result = await loginUser(
                "satvik@example.com",
                "Password123!"
            );

            expect(userFindOneMock).toHaveBeenCalledWith({
                email: "satvik@example.com"
            });

            expect(selectMock).toHaveBeenCalledWith("+passwordHash");

            expect(comparePasswordMock).toHaveBeenCalledWith(
                "Password123!",
                "hashed-password"
            );

            expect(generateTokenMock).toHaveBeenCalledWith("user-123");

            expect(result).toEqual({
                user: "user-123",
                name: "Satvik",
                email: "satvik@example.com",
                token: "mock-jwt-token"
            });
        });


        it("should reject login when the user does not exist", async () => {
            const selectMock = vi.fn().mockResolvedValue(null);

            userFindOneMock.mockReturnValue({
                select: selectMock
            });

            await expect(
                loginUser(
                    "unknown@example.com",
                    "Password123!"
                )
            ).rejects.toThrow("Invalid email or password");

            expect(comparePasswordMock).not.toHaveBeenCalled();
            expect(generateTokenMock).not.toHaveBeenCalled();
        });


        it("should reject login when the password is incorrect", async () => {
            const user = {
                _id: {
                    toString: () => "user-123"
                },
                name: "Satvik",
                email: "satvik@example.com",
                passwordHash: "hashed-password"
            };

            const selectMock = vi.fn().mockResolvedValue(user);

            userFindOneMock.mockReturnValue({
                select: selectMock
            });

            comparePasswordMock.mockResolvedValue(false);

            await expect(
                loginUser(
                    "satvik@example.com",
                    "WrongPassword!"
                )
            ).rejects.toThrow("Invalid email or password");

            expect(generateTokenMock).not.toHaveBeenCalled();
        });

    });


    describe("getCurrentUser", () => {

        it("should return the current user's profile", async () => {
            userFindByIdMock.mockResolvedValue({
                _id: {
                    toString: () => "user-123"
                },
                name: "Satvik",
                email: "satvik@example.com"
            });

            const result = await getCurrentUser("user-123");

            expect(userFindByIdMock).toHaveBeenCalledWith("user-123");

            expect(result).toEqual({
                id: "user-123",
                name: "Satvik",
                email: "satvik@example.com"
            });
        });


        it("should reject when the user does not exist", async () => {
            userFindByIdMock.mockResolvedValue(null);

            await expect(
                getCurrentUser("unknown-user")
            ).rejects.toThrow("User not found");
        });

    });


    describe("revokeToken", () => {

        it("should save the revoked token with its expiry date", async () => {
            const expiresAt = new Date("2027-01-01T00:00:00.000Z");

            await revokeToken("token-123", expiresAt);

            expect(revokedTokenCreateMock).toHaveBeenCalledWith({
                jti: "token-123",
                expiresAt
            });

            expect(revokedTokenCreateMock).toHaveBeenCalledOnce();
        });

    });

});
