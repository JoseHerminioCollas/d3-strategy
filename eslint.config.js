import js from "@eslint/js";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import tseslint from "typescript-eslint";
import stylistic from "@stylistic/eslint-plugin";

export default tseslint.config(
  { ignores: ["dist", "docs"] },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ["**/*.{ts,tsx}"],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
    plugins: {
      "react-hooks": reactHooks,
      "react-refresh": reactRefresh,
      "@stylistic": stylistic,
    },
    rules: {
      "@stylistic/semi": "error",
      ...reactHooks.configs.recommended.rules,
      "react-refresh/only-export-components": [
        "warn",
        { allowConstantExport: true },
      ],
    },
  },
  // Chart modules: CONTRACT.md rules 1, 5 and 10
  {
    files: ["src/charts/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              // Anything except d3, d3-* packages, D3's map companions
              // (topojson-client, world-atlas and their GeoJSON/TopoJSON
              // types), relative paths and @charts/*
              regex:
                "^(?!d3$|d3-|topojson-client$|topojson-specification$|geojson$|world-atlas/|\\.\\.?/|@charts/)",
              message:
                "Chart modules import only D3, its map companions and other chart modules (CONTRACT.md rule 1).",
            },
          ],
        },
      ],
      "no-restricted-globals": [
        "error",
        {
          name: "document",
          message: "Select from the chart's root, not the document (rule 5).",
        },
        {
          name: "window",
          message:
            "Charts get their size from the host, not the page (rule 10).",
        },
      ],
      "no-restricted-syntax": [
        "error",
        {
          selector:
            "CallExpression[callee.object.name='d3'][callee.property.name=/^select(All)?$/][arguments.0.type='Literal']",
          message:
            'd3.select("...") searches the whole page. Select from the chart\'s root (rule 5).',
        },
        {
          selector:
            "CallExpression[callee.name=/^select(All)?$/][arguments.0.type='Literal']",
          message:
            'select("...") searches the whole page. Select from the chart\'s root (rule 5).',
        },
      ],
    },
  },
);
