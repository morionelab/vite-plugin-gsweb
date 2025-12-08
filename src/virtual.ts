import type { FixedOptions } from "./options"

// virtual:gsweb?server
export function serverGs(fixed: FixedOptions): string {
  const className = "VitePlugin"
  const htmlFile = JSON.stringify("index.html")

  return `
export class ${className} {
  static htmlOutput() {
    return HtmlService
      .createTemplateFromFile(${htmlFile})
      .evaluate()
  }
}
`
}

// virtual:gsweb?doget
export function doGetGs(fixed: FixedOptions): string {
  const className = "VitePlugin"

  return `
import { ${className} } from "virtual:gsweb?server"

export function doGet() {
  return ${className}.htmlOutput()
}
`
}

export function clientJs(): string {
  return `
const history = google.scrpt.history
const host = google.script.host
const url = google.script.url

const run = new Proxy(
  {},
  {
    get(_, name) {
      return (...args) =>
        new Promise((resolve, reject) => {
          const run = google.script.run
            .withSuccessHandler(resolve)
            .withFailureHandler(reject)
          
          try {
            run[name](...args)
          } catch (e) {
            reject("unknown function: " + name)
          }
        })
    },
  }
)

export { history, host, url, run }
`
}
