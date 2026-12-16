import globals from "globals";
import js from "@eslint/js";
import tsEslint from "typescript-eslint";
import prettierRecommended from "eslint-plugin-prettier/recommended";

export default tsEslint.config(
  js.configs.recommended,
  tsEslint.configs.recommended,
  {
    ignores: [
      "**/dist/**/*",
      "**/node_modules",
      "packages/*/coverage/**/*",
      "packages/turf/turf.js",
      "packages/turf/turf.min.js",
      "packages/turf/test.example.js",
    ],
  },
  {
    plugins: {
      "@typescript-eslint": tsEslint.plugin,
    },

    languageOptions: {
      globals: {
        ...globals.node,
      },

      parser: tsEslint.parser,
      ecmaVersion: 6,
      sourceType: "module",
    },

    rules: {
      "@typescript-eslint/no-unused-vars": [
        "error",
        {
          argsIgnorePattern: "^_",
        },
      ],

      "@typescript-eslint/explicit-module-boundary-types": "off",
      "@typescript-eslint/no-explicit-any": "off",
      "@typescript-eslint/no-non-null-assertion": "off",
      "@typescript-eslint/no-var-requires": "off",
      "no-constant-condition": "off",
      "no-redeclare": "off",
      "no-var": "off",
      "prefer-const": "off",
      "no-useless-assignment": "off",
    },
  },
  // ban top-level await in our source files
  // Node's commonjs require() of ESM syntax requires that they be synchronous
  {
    files: ["packages/*/index.ts", "packages/*/lib/**/*.ts"],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector:
            "AwaitExpression[argument.type!='AwaitExpression'][parent.type!='FunctionExpression'][parent.type!='FunctionDeclaration'][parent.type!='ArrowFunctionExpression']",
          message: "Top-level await is not allowed.",
        },
      ],
    },
  },
  {
    files: ["packages/*/types.ts", "packages/*/test.ts"],

    rules: {
      "@typescript-eslint/no-unused-vars": "off",
      "@typescript-eslint/no-unused-expressions": "off",
    },
  },
  {
    files: [
      "**/.eslintrc.js",
      "packages/*/bench.js",
      "packages/*/test.js",
      "packages/turf/rollup.config.js",
      "scripts/check-dependencies.js",
    ],

    languageOptions: {
      globals: {
        ...globals.node,
      },
    },
  },
  prettierRecommended
);
