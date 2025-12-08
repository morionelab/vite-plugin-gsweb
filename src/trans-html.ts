import type { OutputBundle } from "rollup"
import type { FixedOptions } from "./options"
import type { EndTag, StartTag, Text } from "parse5-sax-parser"
import { RewritingStream } from "parse5-html-rewriting-stream"

export function transHtmlAndBundle(
  fixed: FixedOptions,
  html: string,
  bundle: OutputBundle
): string {
  const stream = new RewritingStream()
  const root = new RootContext(stream, fixed, bundle)

  const segments: Array<string> = []
  let ctx: RewritingContext = root
  stream
    // writer stream events
    .on("data", (chunk) => segments.push(chunk))
    // html rewriting events
    .on("startTag", (tag, raw) => {
      ctx = ctx.passStartTag(tag, raw)
    })
    .on("endTag", (tag, raw) => {
      ctx = ctx.passEndTag(tag, raw)
    })
    .on("text", (text, raw) => {
      ctx = ctx.passText(text, raw)
    })
  stream.write(html)
  stream.end()

  const newHtml = segments.join("")

  return newHtml
}

//
// abstract rewriting context
//
interface RewritingContext {
  passStartTag(tag: StartTag, raw: string): RewritingContext
  passEndTag(tag: EndTag, raw: string): RewritingContext
  passText(text: Text, raw: string): RewritingContext
}

class BaseContext implements RewritingContext {
  readonly stream: RewritingStream

  protected constructor(stream: RewritingStream) {
    this.stream = stream
  }

  passStartTag(tag: StartTag, raw: string): RewritingContext {
    this.stream.emitRaw(raw)
    return this
  }

  passEndTag(tag: EndTag, raw: string): RewritingContext {
    this.stream.emitRaw(raw)
    return this
  }

  passText(text: Text, raw: string): RewritingContext {
    this.stream.emitRaw(raw)
    return this
  }
}

class BaseDiscardContext implements RewritingContext {
  passStartTag(tag: StartTag, raw: string): RewritingContext {
    return this
  }

  passEndTag(tag: EndTag, raw: string): RewritingContext {
    return this
  }

  passText(text: Text, raw: string): RewritingContext {
    return this
  }
}

//
// root
//
const HEAD_RE = /^head$/i
const LINK_RE = /^link$/i
const SCRIPT_RE = /^script$/i
const BASE_RE = /^base$/i

class RootContext extends BaseContext {
  readonly fixed: FixedOptions
  readonly bundle: OutputBundle

  constructor(
    stream: RewritingStream,
    fixed: FixedOptions,
    bundle: OutputBundle
  ) {
    super(stream)
    this.fixed = fixed
    this.bundle = bundle
  }

  passStartTag(tag: StartTag, raw: string): RewritingContext {
    super.passStartTag(tag, raw)
    if (HEAD_RE.test(tag.tagName)) {
      return new HeadContext(this)
    } else {
      return this
    }
  }

  //
  // called by HeadContext
  //
  tryTransferStyle(tag: StartTag): boolean {
    const rel = tag.attrs.find((attr) => attr.name == "rel")?.value
    const href = tag.attrs.find((attr) => attr.name == "href")?.value

    if (rel !== "stylesheet" || !(href && href.startsWith("/"))) {
      return false
    }
    const fileName = href.substring(1)
    const chunk = this.bundle[fileName]

    if (!(chunk && chunk.type == "asset")) {
      return false
    }

    const source =
      typeof chunk.source === "string"
        ? chunk.source
        : new TextDecoder().decode(chunk.source)

    const outputChunk = this.bundle[this.fixed.stylesHtmlName + ".html"]
    if (!(outputChunk && outputChunk.type == "asset")) {
      return false
    }

    delete this.bundle[fileName]
    outputChunk.source += [``, `<style>`, source, `</style>`, ``].join("\n")

    return true
  }

  tryTransferScript(tag: StartTag): boolean {
    const src = tag.attrs.find((attr) => attr.name == "src")?.value

    if (!(src && src.startsWith("/"))) {
      return false
    }
    const fileName = src.substring(1)
    const chunk = this.bundle[fileName]

    if (!(chunk && chunk.type == "chunk")) {
      return false
    }

    // replace "</script>", "<!--" to "\x3c/script>", "\x3c!--"
    // assuming within the string literal
    const code: string = chunk.code.replace(/<(?=\/script>|!--)/gi, "\\x3c")

    const outputChunk = this.bundle[this.fixed.scriptsHtmlName + ".html"]
    if (!(outputChunk && outputChunk.type == "asset")) {
      return false
    }

    delete this.bundle[fileName]
    outputChunk.source += [
      ``,
      `<script type="module">`,
      code,
      `</script>`,
      ``,
    ].join("\n")

    return true
  }
}

class HeadContext extends BaseContext {
  readonly root: RootContext
  hasBaseTag: boolean

  constructor(root: RootContext) {
    super(root.stream)
    this.root = root
    this.hasBaseTag = false
  }

  passStartTag(tag: StartTag, raw: string): RewritingContext {
    if (SCRIPT_RE.test(tag.tagName) && this.root.tryTransferScript(tag)) {
      // <script> to be removed
      return tag.selfClosing ? this : new TransferedScriptContext(this)
    } else if (LINK_RE.test(tag.tagName) && this.root.tryTransferStyle(tag)) {
      // <link> to be removed
      return tag.selfClosing ? this : new TransferedStyleContext(this)
    } else {
      // tags to be preserved
      if (BASE_RE.test(tag.tagName)) {
        this.hasBaseTag = true
      }
      super.passStartTag(tag, raw)
      return this
    }
  }

  passEndTag(tag: EndTag, raw: string): RewritingContext {
    let next
    if (HEAD_RE.test(tag.tagName)) {
      // extra tags and instructions to be injected
      if (!this.hasBaseTag && !this.root.fixed.noBaseTop) {
        this.injectBaseTop()
      }
      this.injectInstructions()
      next = this.root
    } else {
      next = this
    }
    super.passEndTag(tag, raw)
    return next
  }

  private injectBaseTop() {
    this.stream.emitStartTag({
      tagName: "base",
      attrs: [{ name: "target", value: "_top" }],
      selfClosing: true,
    })
  }

  private injectInstructions() {
    const styles = JSON.stringify(this.root.fixed.stylesHtmlName)
    const scripts = JSON.stringify(this.root.fixed.scriptsHtmlName)

    const lines = [
      ``,
      `<?!= HtmlService.createHtmlOutputFromFile(${styles}).getContent() ?>`,
      `<?!= HtmlService.createHtmlOutputFromFile(${scripts}).getContent() ?>`,
      ``,
    ]

    this.stream.emitRaw(lines.join("\n"))
  }
}

class TransferedScriptContext extends BaseDiscardContext {
  head: HeadContext

  constructor(head: HeadContext) {
    super()
    this.head = head
  }

  passEndTag(tag: EndTag, raw: string): RewritingContext {
    if (SCRIPT_RE.test(tag.tagName)) {
      return this.head
    } else {
      return this
    }
  }
}

class TransferedStyleContext extends BaseContext {
  head: HeadContext
  private suspended: Array<string>

  constructor(head: HeadContext) {
    super(head.stream)
    this.head = head
    this.suspended = []
  }

  passStartTag(tag: StartTag, raw: string): RewritingContext {
    this.suspended.forEach((raw) => {
      this.stream.emitRaw(raw)
    })
    return this.head.passStartTag(tag, raw)
  }

  passEndTag(tag: EndTag, raw: string): RewritingContext {
    if (LINK_RE.test(tag.tagName)) {
      return this.head
    } else {
      this.suspended.forEach((raw) => {
        this.stream.emitRaw(raw)
      })
      return this.head.passEndTag(tag, raw)
    }
  }

  passText(text: Text, raw: string): RewritingContext {
    this.suspended.push(raw)
    return this
  }
}
