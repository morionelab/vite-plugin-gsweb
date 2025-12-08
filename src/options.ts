export type Options = {
  stylesHtmlName?: string
  scriptsHtmlName?: string
  mainJsId?: string
  mainGsName?: string
  manifestJson?: string
  devClientId?: string
  noBaseTop?: boolean
}

export type FixedOptions = {
  stylesHtmlName: string
  scriptsHtmlName: string
  mainJsId: string
  mainGsName: string
  manifestJson: string | null
  devClientId: string | null
  noBaseTop: boolean
}

export function fixOptions(opts?: Options): FixedOptions {
  return {
    stylesHtmlName: opts?.stylesHtmlName ?? "styles",
    scriptsHtmlName: opts?.scriptsHtmlName ?? "scripts",
    mainJsId: opts?.mainJsId ?? "virtual:gsweb?doGet",
    mainGsName: opts?.mainGsName ?? "main",
    manifestJson: opts?.manifestJson ?? null,
    devClientId: opts?.devClientId ?? null,
    noBaseTop: opts?.noBaseTop ?? false,
  }
}
