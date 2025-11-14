import type { PluginOption } from "vite"

const PLUGIN_NAME_PRE = "gsweb-pre"
const PLUGIN_NAME_POST = "gsweb-post"

type Options = {}

function pre(options?: Options): PluginOption {
  return {
    name: PLUGIN_NAME_PRE,
  }
}

function post(): PluginOption {
  return {
    name: PLUGIN_NAME_POST,
  }
}

export default [pre, post] as [typeof pre, typeof post]
