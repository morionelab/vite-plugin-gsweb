import type { AstNode } from "rollup"
import type {
  Program,
  Declaration,
  FunctionDeclaration,
  ClassDeclaration,
} from "estree"
import MagicString from "magic-string"

export function transGs(code: string, ast: Program): string {
  const ms = new MagicString(code)

  ast.body.forEach((node) => {
    //const node = rawNode as AstNode
    const start = (node as AstNode).start
    const end = (node as AstNode).end

    switch (node.type) {
      case "ImportDeclaration":
      case "ExportAllDeclaration":
        ms.remove(start, end)
        break
      case "ExportNamedDeclaration": {
        // preserve declaration if present
        let inner: Declaration | null = null
        if (node.declaration) {
          inner = node.declaration
        }

        if (inner) {
          const innerStart = (inner as unknown as AstNode).start
          const innerEnd = (inner as unknown as AstNode).end
          ms.remove(start, innerStart)
          ms.remove(innerEnd, end)
        } else {
          ms.remove(start, end)
        }
        break
      }
      case "ExportDefaultDeclaration": {
        // preserve declaration if present and named
        let inner: Declaration | null = null
        let preserved = false
        if (node.declaration) {
          if (
            node.declaration.type == "FunctionDeclaration" &&
            node.declaration.id !== null
          ) {
            inner = node.declaration as FunctionDeclaration
          } else if (
            node.declaration.type == "ClassDeclaration" &&
            node.declaration.id !== null
          ) {
            inner = node.declaration as ClassDeclaration
          }
        }

        if (inner) {
          const innerStart = (inner as unknown as AstNode).start
          const innerEnd = (inner as unknown as AstNode).end
          ms.remove(start, innerStart)
          ms.remove(innerEnd, end)
        } else {
          ms.remove(start, end)
        }
      }
    }
  })

  return ms.toString()
}
