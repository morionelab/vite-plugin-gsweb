import path from "node:path"

import type { RollupFsModule } from "rollup"

import type { FixedOptions } from "./options"

export async function loadManifestJson(
  fs: RollupFsModule,
  root: string,
  fixed: FixedOptions
): Promise<Uint8Array | null> {
  const paths = []
  if (fixed.manifestJson) {
    paths.push(path.join(root, fixed.manifestJson))
  } else {
    // default paths
    paths.push(path.join(root, "appsscript.json"))
    paths.push(path.join(root, "src", "appsscript.json"))
  }

  for (const jsonPath of paths) {
    try {
      return await fs.readFile(jsonPath)
    } catch (error) {
      // ignore error
    }
  }
  return null
}
