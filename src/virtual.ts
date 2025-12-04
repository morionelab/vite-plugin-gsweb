import type { FixedOptions } from "./options"

export function doGetGs(fixed: FixedOptions): string {
  const htmlFile = JSON.stringify("index.html")
  return `
export function doGet() {
  return HtmlService
    .createTemplateFromFile(${htmlFile})
    .evaluate()
}
`
}

export function gsRunJs(): string {
  return `
const proxy = new Proxy(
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

export default proxy
`
}
