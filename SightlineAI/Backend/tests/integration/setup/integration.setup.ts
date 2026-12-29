
import { beforeAll, afterAll } from "vitest";
import mongoose from "mongoose";

import { connectDB } from "../../../src/config/database.js";
import {
    connectRedis,
    disconnectRedis,
    redis,
} from "../../../src/config/redis.js";

beforeAll(async () => {
    // Connect to the isolated integration-test database.
    await connectDB();

    // Connect to the isolated integration-test Redis.
    await connectRedis();

    // Start each integration test file with a clean database.
    await mongoose.connection.dropDatabase();

    // Clear previous rate-limit and test data from Redis.
    await redis.flushdb();
});

afterAll(async () => {
    // Close external connections after the test file finishes.
    await Promise.allSettled([
        disconnectRedis(),
        mongoose.disconnect(),
    ]);
});
