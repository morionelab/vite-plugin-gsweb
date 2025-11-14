import { RewritingStream } from 'parse5-html-rewriting-stream';

function fixOptions(o) {
  return {
    stylesHtmlName: o?.stylesHtmlName ?? "styles",
    scriptsHtmlName: o?.scriptsHtmlName ?? "scripts"
  };
}

var __defProp = Object.defineProperty;
var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
var __publicField = (obj, key, value) => __defNormalProp(obj, typeof key !== "symbol" ? key + "" : key, value);
function transHtmlAndBundle(fixed, html, bundle) {
  const stream = new RewritingStream();
  const root = new RootContext(stream, fixed, bundle);
  const segments = [];
  let ctx = root;
  stream.on("data", (chunk) => segments.push(chunk)).on("startTag", (tag, raw) => {
    ctx = ctx.passStartTag(tag, raw);
  }).on("endTag", (tag, raw) => {
    ctx = ctx.passEndTag(tag, raw);
  }).on("text", (text, raw) => {
    ctx = ctx.passText(text, raw);
  });
  stream.write(html);
  stream.end();
  const newHtml = segments.join("");
  return newHtml;
}
class BaseContext {
  constructor(stream) {
    __publicField(this, "stream");
    this.stream = stream;
  }
  passStartTag(tag, raw) {
    this.stream.emitRaw(raw);
    return this;
  }
  passEndTag(tag, raw) {
    this.stream.emitRaw(raw);
    return this;
  }
  passText(text, raw) {
    this.stream.emitRaw(raw);
    return this;
  }
}
class BaseDiscardContext {
  passStartTag(tag, raw) {
    return this;
  }
  passEndTag(tag, raw) {
    return this;
  }
  passText(text, raw) {
    return this;
  }
}
const HEAD_RE = /^head$/i;
const LINK_RE = /^link$/i;
const SCRIPT_RE = /^script$/i;
class RootContext extends BaseContext {
  constructor(stream, fixed, bundle) {
    super(stream);
    __publicField(this, "fixed");
    __publicField(this, "bundle");
    this.fixed = fixed;
    this.bundle = bundle;
  }
  passStartTag(tag, raw) {
    super.passStartTag(tag, raw);
    if (HEAD_RE.test(tag.tagName)) {
      return new HeadContext(this);
    } else {
      return this;
    }
  }
  tryTransferStyle(tag) {
    const rel = tag.attrs.find((attr) => attr.name == "rel")?.value;
    const href = tag.attrs.find((attr) => attr.name == "href")?.value;
    if (rel !== "stylesheet" || !(href && href.startsWith("/"))) {
      return false;
    }
    const fileName = href.substring(1);
    const chunk = this.bundle[fileName];
    if (!(chunk && chunk.type == "asset")) {
      return false;
    }
    const source = typeof chunk.source === "string" ? chunk.source : new TextDecoder().decode(chunk.source);
    const outputChunk = this.bundle[this.fixed.stylesHtmlName + ".html"];
    if (!(outputChunk && outputChunk.type == "asset")) {
      return false;
    }
    delete this.bundle[fileName];
    outputChunk.source += [``, `<style>`, source, `</style>`, ``].join("\n");
    return true;
  }
  tryTransferScript(tag) {
    const src = tag.attrs.find((attr) => attr.name == "src")?.value;
    if (!(src && src.startsWith("/"))) {
      return false;
    }
    const fileName = src.substring(1);
    const chunk = this.bundle[fileName];
    if (!(chunk && chunk.type == "chunk")) {
      return false;
    }
    const code = chunk.code.replace(/<(?=\/script>|!--)/gi, "\\x3c");
    const outputChunk = this.bundle[this.fixed.scriptsHtmlName + ".html"];
    if (!(outputChunk && outputChunk.type == "asset")) {
      return false;
    }
    delete this.bundle[fileName];
    outputChunk.source += [
      ``,
      `<script type="module">`,
      code,
      `<\/script>`,
      ``
    ].join("\n");
    return true;
  }
}
class HeadContext extends BaseContext {
  constructor(root) {
    super(root.stream);
    __publicField(this, "root");
    this.root = root;
  }
  passStartTag(tag, raw) {
    if (SCRIPT_RE.test(tag.tagName) && this.root.tryTransferScript(tag)) {
      return tag.selfClosing ? this : new TransferedScriptContext(this);
    } else if (LINK_RE.test(tag.tagName) && this.root.tryTransferStyle(tag)) {
      return tag.selfClosing ? this : new TransferedStyleContext(this);
    } else {
      super.passStartTag(tag, raw);
      return this;
    }
  }
  passEndTag(tag, raw) {
    let next;
    if (HEAD_RE.test(tag.tagName)) {
      this.injectInstructions();
      next = this.root;
    } else {
      next = this;
    }
    super.passEndTag(tag, raw);
    return next;
  }
  injectInstructions() {
    const styles = JSON.stringify(this.root.fixed.stylesHtmlName);
    const scripts = JSON.stringify(this.root.fixed.scriptsHtmlName);
    const lines = [
      ``,
      `<?!= HtmlService.createHtmlOutputFromFile(${styles}).getContent() ?>`,
      `<?!= HtmlService.createHtmlOutputFromFile(${scripts}).getContent() ?>`,
      ``
    ];
    this.stream.emitRaw(lines.join("\n"));
  }
}
class TransferedScriptContext extends BaseDiscardContext {
  constructor(head) {
    super();
    __publicField(this, "head");
    this.head = head;
  }
  passEndTag(tag, raw) {
    if (SCRIPT_RE.test(tag.tagName)) {
      return this.head;
    } else {
      return this;
    }
  }
}
class TransferedStyleContext extends BaseContext {
  constructor(head) {
    super(head.stream);
    __publicField(this, "head");
    __publicField(this, "suspended");
    this.head = head;
    this.suspended = [];
  }
  passStartTag(tag, raw) {
    this.suspended.forEach((raw2) => {
      this.stream.emitRaw(raw2);
    });
    return this.head.passStartTag(tag, raw);
  }
  passEndTag(tag, raw) {
    if (LINK_RE.test(tag.tagName)) {
      return this.head;
    } else {
      this.suspended.forEach((raw2) => {
        this.stream.emitRaw(raw2);
      });
      return this.head.passEndTag(tag, raw);
    }
  }
  passText(text, raw) {
    this.suspended.push(raw);
    return this;
  }
}

const PLUGIN_NAME = "gsweb";
function index(options) {
  const fixed = fixOptions(options);
  let build = false;
  return {
    name: PLUGIN_NAME,
    configResolved(config) {
      build = config.command === "build";
    },
    buildStart() {
      if (build) {
        this.emitFile({
          type: "asset",
          fileName: fixed.stylesHtmlName + ".html",
          needsCodeReference: false,
          source: ""
        });
        this.emitFile({
          type: "asset",
          fileName: fixed.scriptsHtmlName + ".html",
          needsCodeReference: false,
          source: ""
        });
      }
    },
    transformIndexHtml: {
      order: "post",
      handler(html, ctx) {
        if (build && ctx.bundle) {
          return transHtmlAndBundle(fixed, html, ctx.bundle);
        }
      }
    }
  };
}

export { index as default };
