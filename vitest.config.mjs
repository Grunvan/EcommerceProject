import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    testTimeout: 30000,
    hookTimeout: 30000,
    pool: "forks",
    poolOptions: {
      forks: {
        singleFork: true,
      },
    },
    coverage: {
      provider: "v8",
      reporter: ["text", "lcov", "json-summary"],
      include: [
        "ecommerce-front/pages/api/**/*.js",
        "ecommerce-admin/pages/api/**/*.js",
      ],
      exclude: [
        "**/auth/**",
        "**/hello.js",
        "**/upload.js",
      ],
    },
  },
});
