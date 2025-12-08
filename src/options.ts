export type Options = {
  stylesHtmlName?: string
  scriptsHtmlName?: string
  mainJsId?: string
  mainGsName?: string
  manifestJson?: string
  gsRunDevId?: string
  noBaseTop?: boolean
}

export type FixedOptions = {
  stylesHtmlName: string
  scriptsHtmlName: string
  mainJsId: string
  mainGsName: string
  manifestJson: string | null
  gsRunDevId: string | null
  noBaseTop: boolean
}

export function fixOptions(opts?: Options): FixedOptions {
  return {
    stylesHtmlName: opts?.stylesHtmlName ?? "styles",
    scriptsHtmlName: opts?.scriptsHtmlName ?? "scripts",
    mainJsId: opts?.mainJsId ?? "virtual:gsweb?doGet",
    mainGsName: opts?.mainGsName ?? "main",
    manifestJson: opts?.manifestJson ?? null,
    gsRunDevId: opts?.gsRunDevId ?? null,
    noBaseTop: opts?.noBaseTop ?? false,
  }
}
