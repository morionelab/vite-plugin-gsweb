import type { PluginOption, Logger } from "vite"
import { createLogger } from "vite"

import { type Options, fixOptions } from "./options"
import { transHtmlAndBundle } from "./trans-html"
import { transGs } from "./trans-gs"
import * as virtual from "./virtual"
import { loadManifestJson } from "./misc"

const PLUGIN_NAME = "gsweb"
const VIRTUAL_ID_RE = /^virtual:gsweb\?([a-z]+)$/i
const RESOLVED_ID_SERVER = "\0gsweb?server"
const RESOLVED_ID_CLIENT = "\0gsweb?client"
const RESOLVED_ID_DO_GET = "\0gsweb?doGet"

const DUMMY_MAIN = "__gsweb.js"

export default function (options?: Options): PluginOption {
  const fixed = fixOptions(options)
  let root = "."
  let build = false
  let logger: Logger | null = null
  let gsRunId: string | null | undefined = undefined

  return {
    name: PLUGIN_NAME,

    configResolved(config) {
      build = config.command === "build"
      root = config.root
      logger =
        config.customLogger ??
        createLogger(undefined, {
          prefix: PLUGIN_NAME,
        })
    },

    async buildStart() {
      if (build) {
        // emit manifest json
        const manifestJson = await loadManifestJson(this.fs, root, fixed)
        if (manifestJson) {
          this.emitFile({
            type: "asset",
            fileName: "appsscript.json",
            needsCodeReference: false,
            source: manifestJson,
          })
        } else {
          logger?.warn("appsscript.json is missing", { timestamp: true })
        }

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
        // emit main js
        this.emitFile({
          type: "chunk",
          id: fixed.mainJsId,
          fileName: DUMMY_MAIN,
          preserveSignature: "strict",
        })
      }
    },

    resolveId(source) {
      const match = VIRTUAL_ID_RE.exec(source)
      if (!match) return

      const key = match[1]?.toLowerCase()
      if (key == "server") {
        if (build) {
          return RESOLVED_ID_SERVER
        }
      } else if (key == "doget") {
        if (build) {
          return RESOLVED_ID_DO_GET
        }
      } else if (key == "client") {
        if (build) {
          return RESOLVED_ID_CLIENT
        } else {
          if (fixed.devClientId) {
            const resolved = this.resolve(fixed.devClientId)
            if (!resolved) {
              logger?.error("failed in resolving devClientId")
            }
            return resolved
          } else {
            logger?.error(
              "devClientId must be set to use virtual:gsweb?client in dev"
            )
          }
        }
      }
    },

    load(id) {
      if (build) {
        if (id == RESOLVED_ID_SERVER) {
          return {
            code: virtual.serverGs(fixed),
          }
        } else if (id == RESOLVED_ID_DO_GET) {
          return {
            code: virtual.doGetGs(fixed),
          }
        } else if (id == RESOLVED_ID_CLIENT) {
          return {
            code: virtual.clientJs(),
          }
        }
      }
    },

    renderChunk(code, chunk, options, meta) {
      if (build && chunk.fileName == DUMMY_MAIN) {
        const ast = this.parse(code)
        const trans = transGs(code, ast)

        this.emitFile({
          type: "prebuilt-chunk",
          fileName: fixed.mainGsName + ".js",
          code: trans,
        })

        //this module is removed by generateBundle
        return ""
      }
    },

    generateBundle(options, bundle) {
      if (build) {
        delete bundle[DUMMY_MAIN]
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
