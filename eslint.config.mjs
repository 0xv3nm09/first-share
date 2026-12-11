import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // the Solidity workspace is linted by its own toolchain, not by ESLint
    "contracts/**",
    // Vercel CLI build output — generated, never hand-edited
    ".vercel/**",
  ]),
  // FR-12 module boundaries (workbook §20) — "that import rule IS FR-12, made testable":
  // core is deterministic — no model client, no committee prose path.
  {
    files: ["src/core/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["openai", "@/lib/model-client", "@/committee/*"],
              message: "FR-12: core owns the facts and must never import an LLM client or committee code.",
            },
          ],
        },
      ],
    },
  },
  // committee writes prose only — no chain-writing client may be imported.
  {
    files: ["src/committee/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["viem", "wagmi", "@base-org/account", "@/lib/wallet", "@/core/tx-builder", "@/core/route-builder"],
              message: "FR-12: committee output is prose; no code path may lead from a model to a transaction.",
            },
          ],
        },
      ],
    },
  },
  // review M4: the API layer is where paths meet — no model client may be
  // imported into any route handler, so composition can never bridge the gap
  {
    files: ["src/app/api/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["openai", "@/lib/model-client"],
              message: "FR-12 (review M4): route handlers compose code-owned facts; the model client may not appear here.",
            },
          ],
        },
      ],
    },
  },
]);

export default eslintConfig;
