import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: { "@": path.resolve(import.meta.dirname, "src") },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
    globalSetup: ["./tests/global-setup.ts"],
    // Integration tests share one database; run files sequentially.
    fileParallelism: false,
    // Integration tests hash passwords with scrypt and hit Postgres; allow for slow CI machines.
    testTimeout: 30_000,
  },
});
