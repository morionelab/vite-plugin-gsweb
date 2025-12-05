export type Options = {
  stylesHtmlName?: string
  scriptsHtmlName?: string
  mainJsId?: string
  mainGsName?: string
  manifestJson?: string
  gsRunDevId?: string
}

export type FixedOptions = {
  stylesHtmlName: string
  scriptsHtmlName: string
  mainJsId: string
  mainGsName: string
  manifestJson: string | null
  gsRunDevId: string | null
}

export function fixOptions(o?: Options): FixedOptions {
  return {
    stylesHtmlName: o?.stylesHtmlName ?? "styles",
    scriptsHtmlName: o?.scriptsHtmlName ?? "scripts",
    mainJsId: o?.mainJsId ?? "virtual:gsweb?doGet",
    mainGsName: o?.mainGsName ?? "main",
    manifestJson: o?.manifestJson ?? null,
    gsRunDevId: o?.gsRunDevId ?? null,
  }
}
