import { createLogger } from 'vite';
import { RewritingStream } from 'parse5-html-rewriting-stream';
import MagicString from 'magic-string';
import path from 'node:path';

function fixOptions(opts) {
  return {
    stylesHtmlName: opts?.stylesHtmlName ?? "styles",
    scriptsHtmlName: opts?.scriptsHtmlName ?? "scripts",
    mainJsId: opts?.mainJsId ?? "virtual:gsweb?doGet",
    mainGsName: opts?.mainGsName ?? "main",
    manifestJson: opts?.manifestJson ?? null,
    devClientId: opts?.devClientId ?? null,
    noBaseTop: opts?.noBaseTop ?? false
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
const BASE_RE = /^base$/i;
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
  //
  // called by HeadContext
  //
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
    __publicField(this, "hasBaseTag");
    this.root = root;
    this.hasBaseTag = false;
  }
  passStartTag(tag, raw) {
    if (SCRIPT_RE.test(tag.tagName) && this.root.tryTransferScript(tag)) {
      return tag.selfClosing ? this : new TransferedScriptContext(this);
    } else if (LINK_RE.test(tag.tagName) && this.root.tryTransferStyle(tag)) {
      return tag.selfClosing ? this : new TransferedStyleContext(this);
    } else {
      if (BASE_RE.test(tag.tagName)) {
        this.hasBaseTag = true;
      }
      super.passStartTag(tag, raw);
      return this;
    }
  }
  passEndTag(tag, raw) {
    let next;
    if (HEAD_RE.test(tag.tagName)) {
      if (!this.hasBaseTag && !this.root.fixed.noBaseTop) {
        this.injectBaseTop();
      }
      this.injectInstructions();
      next = this.root;
    } else {
      next = this;
    }
    super.passEndTag(tag, raw);
    return next;
  }
  injectBaseTop() {
    this.stream.emitStartTag({
      tagName: "base",
      attrs: [{ name: "target", value: "_top" }],
      selfClosing: true
    });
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

function transGs(code, ast) {
  const ms = new MagicString(code);
  ast.body.forEach((node) => {
    const start = node.start;
    const end = node.end;
    switch (node.type) {
      case "ImportDeclaration":
      case "ExportAllDeclaration":
        ms.remove(start, end);
        break;
      case "ExportNamedDeclaration": {
        let inner = null;
        if (node.declaration) {
          inner = node.declaration;
        }
        if (inner) {
          const innerStart = inner.start;
          const innerEnd = inner.end;
          ms.remove(start, innerStart);
          ms.remove(innerEnd, end);
        } else {
          ms.remove(start, end);
        }
        break;
      }
      case "ExportDefaultDeclaration": {
        let inner = null;
        if (node.declaration) {
          if (node.declaration.type == "FunctionDeclaration" && node.declaration.id !== null) {
            inner = node.declaration;
          } else if (node.declaration.type == "ClassDeclaration" && node.declaration.id !== null) {
            inner = node.declaration;
          }
        }
        if (inner) {
          const innerStart = inner.start;
          const innerEnd = inner.end;
          ms.remove(start, innerStart);
          ms.remove(innerEnd, end);
        } else {
          ms.remove(start, end);
        }
      }
    }
  });
  return ms.toString();
}

function serverGs(fixed) {
  const className = "VitePlugin";
  const htmlFile = JSON.stringify("index.html");
  return `
export class ${className} {
  static htmlOutput() {
    return HtmlService
      .createTemplateFromFile(${htmlFile})
      .evaluate()
  }
}
`;
}
function doGetGs(fixed) {
  const className = "VitePlugin";
  return `
import { ${className} } from "virtual:gsweb?server"

export function doGet() {
  return ${className}.htmlOutput()
}
`;
}
function clientJs() {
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
`;
}

async function loadManifestJson(fs, root, fixed) {
  const paths = [];
  if (fixed.manifestJson) {
    paths.push(path.join(root, fixed.manifestJson));
  } else {
    paths.push(path.join(root, "appsscript.json"));
    paths.push(path.join(root, "src", "appsscript.json"));
  }
  for (const jsonPath of paths) {
    try {
      return await fs.readFile(jsonPath);
    } catch (error) {
    }
  }
  return null;
}

const PLUGIN_NAME = "gsweb";
const VIRTUAL_ID_RE = /^virtual:gsweb\?([a-z]+)$/i;
const RESOLVED_ID_SERVER = "\0gsweb?server";
const RESOLVED_ID_CLIENT = "\0gsweb?client";
const RESOLVED_ID_DO_GET = "\0gsweb?doGet";
const DUMMY_MAIN = "__gsweb.js";
function index(options) {
  const fixed = fixOptions(options);
  let root = ".";
  let build = false;
  let logger = null;
  return {
    name: PLUGIN_NAME,
    configResolved(config) {
      build = config.command === "build";
      root = config.root;
      logger = config.customLogger ?? createLogger(void 0, {
        prefix: PLUGIN_NAME
      });
    },
    async buildStart() {
      if (build) {
        const manifestJson = await loadManifestJson(this.fs, root, fixed);
        if (manifestJson) {
          this.emitFile({
            type: "asset",
            fileName: "appsscript.json",
            needsCodeReference: false,
            source: manifestJson
          });
        } else {
          logger?.warn("appsscript.json is missing", { timestamp: true });
        }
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
        this.emitFile({
          type: "chunk",
          id: fixed.mainJsId,
          fileName: DUMMY_MAIN,
          preserveSignature: "strict"
        });
      }
    },
    resolveId(source) {
      const match = VIRTUAL_ID_RE.exec(source);
      if (!match) return;
      const key = match[1]?.toLowerCase();
      if (key == "server") {
        if (build) {
          return RESOLVED_ID_SERVER;
        }
      } else if (key == "doget") {
        if (build) {
          return RESOLVED_ID_DO_GET;
        }
      } else if (key == "client") {
        if (build) {
          return RESOLVED_ID_CLIENT;
        } else {
          if (fixed.devClientId) {
            const resolved = this.resolve(fixed.devClientId);
            if (!resolved) {
              logger?.error("failed in resolving devClientId");
            }
            return resolved;
          } else {
            logger?.error(
              "devClientId must be set to use virtual:gsweb?client in dev"
            );
          }
        }
      }
    },
    load(id) {
      if (build) {
        if (id == RESOLVED_ID_SERVER) {
          return {
            code: serverGs()
          };
        } else if (id == RESOLVED_ID_DO_GET) {
          return {
            code: doGetGs()
          };
        } else if (id == RESOLVED_ID_CLIENT) {
          return {
            code: clientJs()
          };
        }
      }
    },
    renderChunk(code, chunk, options2, meta) {
      if (build && chunk.fileName == DUMMY_MAIN) {
        const ast = this.parse(code);
        const trans = transGs(code, ast);
        this.emitFile({
          type: "prebuilt-chunk",
          fileName: fixed.mainGsName + ".js",
          code: trans
        });
        return "";
      }
    },
    generateBundle(options2, bundle) {
      if (build) {
        delete bundle[DUMMY_MAIN];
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
