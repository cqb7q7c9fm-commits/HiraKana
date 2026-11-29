import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    // Unit tests sit beside the logic; Playwright specs in tests/e2e have their own runner.
    include: ["src/**/*.test.ts"],
    environment: "node",
  },
});
