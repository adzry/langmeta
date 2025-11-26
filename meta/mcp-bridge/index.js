// Simple MCP Bridge stub
import http from "http";
import { WebSocketServer } from "ws";

const HTTP_PORT = 8081;
const WS_PORT = 9001;

const server = http.createServer((req, res) => {
  res.writeHead(200, { "Content-Type": "application/json" });
  res.end(JSON.stringify({ status: "ok", service: "mcp-bridge" }));
});

server.listen(HTTP_PORT, () => {
  console.log(`MCP Bridge HTTP listening on http://127.0.0.1:${HTTP_PORT}`);
});

const wss = new WebSocketServer({ port: WS_PORT });

wss.on("connection", (ws) => {
  console.log("Client connected to MCP Bridge WS");
  ws.send(JSON.stringify({ type: "welcome", message: "MCP Bridge stub ready" }));
});

console.log("MCP Bridge stub started.");
