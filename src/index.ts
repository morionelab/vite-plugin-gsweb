import type { PluginOption } from "vite"

import { type Options, fixOptions } from "./options"
import { transHtmlAndBundle } from "./trans-html"

const PLUGIN_NAME = "gsweb"

export default function (options?: Options): PluginOption {
  const fixed = fixOptions(options)
  let build = false

  return {
    name: PLUGIN_NAME,

    configResolved(config) {
      build = config.command === "build"
    },

    buildStart() {
      if (build) {
        // emit empty styles html
        this.emitFile({
          type: "asset",
          fileName: fixed.stylesHtmlName + ".html",
          needsCodeReference: false,
          source: "",
        })
        // emit empty scripts html
        this.emitFile({
          type: "asset",
          fileName: fixed.scriptsHtmlName + ".html",
          needsCodeReference: false,
          source: "",
        })
      }
    },

    transformIndexHtml: {
      order: "post",
      handler(html, ctx) {
        if (build && ctx.bundle) {
          return transHtmlAndBundle(fixed, html, ctx.bundle)
        }
      },
    },
  }
}
