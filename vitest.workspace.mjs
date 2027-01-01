import path from "path";
import { defineWorkspace } from "vitest/config";

export default defineWorkspace([
  {
    extends: "./vitest.config.mjs",
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "ecommerce-front"),
        mongoose: path.resolve(__dirname, "ecommerce-front/node_modules/mongoose"),
        "next-auth": path.resolve(__dirname, "ecommerce-front/node_modules/next-auth"),
        stripe: path.resolve(__dirname, "ecommerce-front/node_modules/stripe"),
        micro: path.resolve(__dirname, "ecommerce-front/node_modules/micro"),
      },
    },
    test: {
      name: "front",
      include: ["tests/api/front/**/*.test.js", "tests/unit/**/*.test.js"],
    },
  },
  {
    extends: "./vitest.config.mjs",
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "ecommerce-admin"),
        mongoose: path.resolve(__dirname, "ecommerce-admin/node_modules/mongoose"),
        "next-auth": path.resolve(__dirname, "ecommerce-admin/node_modules/next-auth"),
      },
    },
    test: {
      name: "admin",
      include: ["tests/api/admin/**/*.test.js"],
    },
  },
]);
