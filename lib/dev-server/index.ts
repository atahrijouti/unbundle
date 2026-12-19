#!/usr/bin/env node

import fs from "node:fs"
import path from "node:path"
import { createServer, type IncomingMessage, type ServerResponse } from "node:http"
import type { AddressInfo } from "node:net"
import { WebSocketServer, type WebSocket } from "ws"

import { producePage } from "../page-assembly"
import { copyNodeModulesDependencies, prepareDist, transpileTsFiles } from "../transpile"
import { cantListPagesMessage, getPages, pagesFolder, SERVED_MIME_TYPES } from "../utils/lib"
import { debounce } from "../utils/functions"
import { copyKeepingStructure, folderExists, remakeDir } from "../utils/fs"
import { escapeHtml } from "../utils/html"
import * as messages from "../utils/messages"
import { loadConfig } from "../config"
import { version } from "../../package.json"

console.log(`unbundle v${version}`)

process.env.NODE_ENV ??= "development"

const config = await loadConfig()

const IGNORED_EXTENSIONS = new Set([".bck"])

const site = { srcFolder: config.SRC_FOLDER, baseUrl: config.BASE_URL }

const LIVE_RELOAD_SCRIPT = `<script>
  {
    const ws = new WebSocket(location.origin.replace(/^http/, "ws"));
    ws.onmessage = function (event) {
        if (event.data === "reload") {
            console.log("File change detected, reloading page...");
            window.location.reload();
        }
    };
    ws.onerror = function (error) {
        console.error("WebSocket error:", error);
    };
    ws.onclose = function () {
        console.log("WebSocket connection closed");
        setTimeout(()=>{ window.location.reload(); }, 1000)
    };
  }
  </script>`

const errorPageHtml = (pageName: string, message: string) =>
  `<title>${escapeHtml(pageName)} - 500</title><pre>${escapeHtml(message)}</pre>${LIVE_RELOAD_SCRIPT}`

const sockets = new Set<WebSocket>()

const reloadPageMessage = (ws: WebSocket) => {
  ws.send("reload")
}

const reloadDevEnvironment = debounce(() => {
  sockets.forEach((ws) => {
    reloadPageMessage(ws)
  })
}, 750)

await remakeDir(config.DIST_FOLDER)

try {
  await prepareDist(config)
} catch (err) {
  console.error("Error preparing dist:", err)
}

const pendingChanges = new Set<string>()
let pendingNodeModulesCopy = false

const flushChanges = debounce(async () => {
  const files = [...pendingChanges]
  pendingChanges.clear()

  const copyNodeModules = pendingNodeModulesCopy
  pendingNodeModulesCopy = false

  try {
    const tsFiles = files.filter((f) => path.extname(f) === ".ts")
    const otherFiles = files.filter((f) => path.extname(f) !== ".ts")

    const tasks: Promise<unknown>[] = []
    if (copyNodeModules) {
      tasks.push(copyNodeModulesDependencies(config))
    }
    if (tsFiles.length > 0) {
      tasks.push(transpileTsFiles(tsFiles, config))
    }
    tasks.push(
      ...otherFiles.map((f) => copyKeepingStructure(f, config.SRC_FOLDER, config.DIST_FOLDER)),
    )

    const results = await Promise.allSettled(tasks)
    const failure = results.find((result) => result.status === "rejected")
    if (failure) throw failure.reason
  } catch (err) {
    console.error("Error during transpilation:", err)
  }

  reloadDevEnvironment()
}, 50)

const watcher = fs.watch(config.SRC_FOLDER, { recursive: true, persistent: true })
watcher.on("change", (_, filename) => {
  if (!filename || typeof filename !== "string") return
  if (IGNORED_EXTENSIONS.has(path.extname(filename))) return

  const fullPath = path.join(config.SRC_FOLDER, filename)
  if (!fs.existsSync(fullPath) || !fs.statSync(fullPath).isFile()) return

  if (filename === "import-map.json") {
    pendingNodeModulesCopy = true
  }

  pendingChanges.add(fullPath)
  flushChanges()
})

const serveStaticFile = async (
  filePath: string,
): Promise<{ body: Buffer; contentType: string } | null> => {
  let resolvedPath = filePath
  try {
    const stat = fs.statSync(filePath)
    if (stat.isDirectory()) {
      const dirIndexStat = fs.statSync(path.join(filePath, "index.html"))
      if (!dirIndexStat.isFile()) {
        return null
      }
      resolvedPath = path.join(filePath, "index.html")
    }
  } catch {
    return null
  }

  const ext = path.extname(resolvedPath).toLowerCase()
  const contentType = SERVED_MIME_TYPES[ext] ?? "application/octet-stream"
  const body = await fs.promises.readFile(resolvedPath)
  return { body, contentType }
}

const answerRequest = async (req: IncomingMessage, res: ServerResponse) => {
  const url = new URL(req.url ?? "/", "http://localhost")
  let pageName = url.pathname.slice(1)
  if (url.pathname === "/") {
    pageName = "home"
  }

  const noPagesFolder = !folderExists(pagesFolder(config.SRC_FOLDER))
  if (noPagesFolder) {
    const message = cantListPagesMessage(config.SRC_FOLDER)
    console.error(message)
    res.writeHead(500, { "Content-Type": "text/html" })
    res.end(errorPageHtml(pageName, message))
    return
  }

  const pages = new Set(getPages(config.SRC_FOLDER))

  if (pages.has(pageName)) {
    console.log(`Route :\t ${pageName} - ${Date.now()}`)
    const page = await producePage(pageName, site, {
      mode: "development",
      append: { scripts: LIVE_RELOAD_SCRIPT },
    })
    if ("error" in page) {
      console.error(page.error)
      res.writeHead(500, { "Content-Type": "text/html" })
      res.end(errorPageHtml(pageName, page.error))
      return
    }
    res.writeHead(200, { "Content-Type": "text/html" })
    res.end(page.html)
    return
  }

  const distFile = await serveStaticFile(`${config.DIST_FOLDER}${url.pathname}`)
  if (distFile) {
    res.writeHead(200, { "Content-Type": distFile.contentType })
    res.end(distFile.body)
    return
  }

  const publicFile = await serveStaticFile(`${config.PUBLIC_FOLDER}${url.pathname}`)
  if (publicFile) {
    res.writeHead(200, { "Content-Type": publicFile.contentType })
    res.end(publicFile.body)
    return
  }

  res.writeHead(404, { "Content-Type": "text/html" })
  res.end("404 :-/")
}

const server = createServer(async (req, res) => {
  try {
    await answerRequest(req, res)
  } catch (err) {
    const message = `Unexpected error while answering the request: ${messages.errorDetails(err)}`
    console.error(message)
    res.writeHead(500, { "Content-Type": "text/html" })
    res.end(errorPageHtml(req.url ?? "/", message))
  }
})

const listen = (port: number): Promise<AddressInfo> => {
  return new Promise((resolve, reject) => {
    const onError = (err: NodeJS.ErrnoException) => {
      server.off("listening", onListening)
      if (err.code === "EADDRINUSE" && port !== 0 && port < 65535) {
        resolve(listen(port + 1))
      } else {
        reject(err)
      }
    }
    const onListening = () => {
      server.off("error", onError)
      resolve(server.address() as AddressInfo)
    }
    server.once("error", onError)
    server.once("listening", onListening)
    server.listen(port, config.HOST)
  })
}

const { port } = await listen(config.PORT)

// Attached once listening: the socket server rethrows the server's errors, ports already in use included
const wss = new WebSocketServer({ server })
wss.on("connection", (ws) => {
  sockets.add(ws)
  ws.on("close", () => {
    sockets.delete(ws)
  })
})

let host = config.HOST ?? "localhost"
if (host.includes(":")) {
  host = `[${host}]`
}
console.log(`Server running on http://${host}:${port}`)
