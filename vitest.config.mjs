import path from "path";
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
    workspace: [
      {
        extends: true,
        resolve: {
          alias: {
            "@": path.resolve(__dirname, "ecommerce-front"),
          },
        },
        test: {
          name: "front",
          include: ["tests/api/front/**/*.test.js", "tests/unit/**/*.test.js"],
        },
      },
      {
        extends: true,
        resolve: {
          alias: {
            "@": path.resolve(__dirname, "ecommerce-admin"),
          },
        },
        test: {
          name: "admin",
          include: ["tests/api/admin/**/*.test.js"],
        },
      },
    ],
  },
});
