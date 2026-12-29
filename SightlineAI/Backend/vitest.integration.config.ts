
import { defineConfig } from "vitest/config";
import dotenv from "dotenv";

dotenv.config({
    path: ".env.test",
    override: true,
});

export default defineConfig({
    test: {
        include: ["tests/integration/**/*.integration.test.ts"],
        setupFiles: ["tests/integration/setup/integration.setup.ts"],
        environment: "node",
        clearMocks: true,
        restoreMocks: true,
        mockReset: true,
        testTimeout: 30000,
        hookTimeout: 30000,
        fileParallelism: false,
    },
});
