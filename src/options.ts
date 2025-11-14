export type Options = {
  stylesHtmlName?: string
  scriptsHtmlName?: string
}

export type FixedOptions = {
  stylesHtmlName: string
  scriptsHtmlName: string
}

export function fixOptions(o?: Options): FixedOptions {
  return {
    stylesHtmlName: o?.stylesHtmlName ?? "styles",
    scriptsHtmlName: o?.scriptsHtmlName ?? "scripts",
  }
}
