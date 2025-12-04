import { defineConfig } from "rollup"
import esbuild from "rollup-plugin-esbuild"
import dts from "rollup-plugin-dts"

export default defineConfig([
  {
    input: "src/index.ts",
    output: {
      dir: "dist",
      format: "es",
    },
    external: [
      /^node:/,
      "magic-string",
      "parse5-html-rewriting-stream",
      "vite",
    ],
    plugins: [esbuild()],
  },
  {
    input: "src/index.ts",
    output: {
      dir: "dist",
      format: "es",
    },
    plugins: [dts()],
  },
])
