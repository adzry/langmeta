// MCP Bridge: exposes a WebSocket JSON-RPC endpoint that fans out
// to local MCP servers (fs-tools, python-tools) over stdio.

import http from "http";
import { WebSocketServer } from "ws";
import { spawn } from "child_process";
import readline from "readline";
import path from "path";
import { fileURLToPath } from "url";

const HTTP_PORT = 8081;
const WS_PORT = 9001;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// --- Child MCP server management ------------------------------------------------

function startMcpServer(name, relativePath) {
  const scriptPath = path.join(__dirname, "..", "mcp-servers", relativePath);
  const proc = spawn("node", [scriptPath], {
    stdio: ["pipe", "pipe", "pipe"]
  });

  const rl = readline.createInterface({
    input: proc.stdout,
    crlfDelay: Infinity
  });

  proc.stderr.on("data", (chunk) => {
    console.error(`[${name}]`, chunk.toString().trim());
  });

  proc.on("close", (code) => {
    console.error(`[${name}] exited with code ${code}`);
  });

  return { proc, rl };
}

const servers = {
  "fs-tools": startMcpServer("fs-tools", path.join("fs-tools", "index.js")),
  "python-tools": startMcpServer(
    "python-tools",
    path.join("python-tools", "index.js")
  )
};

// Map of internal RPC IDs -> { ws, clientId, serverName }
const pending = new Map();

function makeInternalId(serverName, clientId) {
  return `${serverName}:${clientId}:${Date.now()}:${Math.random()
    .toString(36)
    .slice(2)}`;
}

// Wire child stdout -> WebSocket clients
for (const [serverName, handle] of Object.entries(servers)) {
  handle.rl.on("line", (line) => {
    if (!line.trim()) return;
    let msg;
    try {
      msg = JSON.parse(line);
    } catch {
      console.error(`[${serverName}] invalid JSON from child:`, line);
      return;
    }

    const { id, ...rest } = msg;
    if (!id || !pending.has(id)) {
      // Notifications or unknown IDs are ignored.
      return;
    }

    const entry = pending.get(id);
    pending.delete(id);
    if (!entry.ws || entry.ws.readyState !== entry.ws.OPEN) {
      return;
    }

    const outbound = { jsonrpc: "2.0", id: entry.clientId, ...rest };
    entry.ws.send(JSON.stringify(outbound));
  });
}

// --- HTTP health + metadata -----------------------------------------------------

const server = http.createServer((req, res) => {
  if (req.url === "/servers") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(
      JSON.stringify({
        status: "ok",
        service: "mcp-bridge",
        servers: Object.keys(servers)
      })
    );
    return;
  }

  res.writeHead(200, { "Content-Type": "application/json" });
  res.end(
    JSON.stringify({
      status: "ok",
      service: "mcp-bridge",
      websocket: `ws://localhost:${WS_PORT}`,
      servers: Object.keys(servers)
    })
  );
});

server.listen(HTTP_PORT, () => {
  console.log(`MCP Bridge HTTP listening on http://127.0.0.1:${HTTP_PORT}`);
});

// --- WebSocket JSON-RPC endpoint -----------------------------------------------

const wss = new WebSocketServer({ port: WS_PORT });

wss.on("connection", (ws) => {
  console.log("Client connected to MCP Bridge WS");

  ws.send(
    JSON.stringify({
      jsonrpc: "2.0",
      method: "bridge_welcome",
      params: {
        message: "MCP Bridge ready",
        servers: Object.keys(servers)
      }
    })
  );

  ws.on("message", (data) => {
    let msg;
    try {
      msg = JSON.parse(data.toString());
    } catch {
      ws.send(
        JSON.stringify({
          jsonrpc: "2.0",
          error: { code: -32700, message: "Invalid JSON" }
        })
      );
      return;
    }

    const { id, method, params = {} } = msg;

    // Bridge-level method: list available MCP servers
    if (method === "list_servers") {
      ws.send(
        JSON.stringify({
          jsonrpc: "2.0",
          id,
          result: { servers: Object.keys(servers) }
        })
      );
      return;
    }

    const serverName = params.server;
    if (!serverName || !servers[serverName]) {
      ws.send(
        JSON.stringify({
          jsonrpc: "2.0",
          id,
          error: {
            code: -32602,
            message: `Unknown or missing server param: ${serverName}`
          }
        })
      );
      return;
    }

    const { proc } = servers[serverName];
    if (!proc.stdin.writable) {
      ws.send(
        JSON.stringify({
          jsonrpc: "2.0",
          id,
          error: {
            code: -32001,
            message: `Server ${serverName} is not available`
          }
        })
      );
      return;
    }

    const internalId = makeInternalId(serverName, id ?? "");
    pending.set(internalId, { ws, clientId: id, serverName });

    const { server: _omit, ...forwardParams } = params;

    const forward = {
      jsonrpc: "2.0",
      id: internalId,
      method,
      params: forwardParams
    };

    proc.stdin.write(JSON.stringify(forward) + "\n");
  });
});

console.log("MCP Bridge running with WebSocket + local MCP servers.");
