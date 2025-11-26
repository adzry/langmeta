#!/usr/bin/env node

// Minimal MCP-style JSON-RPC server for filesystem tools over stdio.
// This is compatible with MCP hosts that speak JSON-RPC 2.0 to the process.

import fs from "fs";
import path from "path";
import readline from "readline";

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
  terminal: false
});

function send(message) {
  process.stdout.write(JSON.stringify(message) + "\n");
}

function listTools(id) {
  send({
    jsonrpc: "2.0",
    id,
    result: {
      tools: [
        {
          name: "list_dir",
          description: "List files in a directory",
          inputSchema: {
            type: "object",
            properties: {
              dir: { type: "string", description: "Directory path" }
            },
            required: ["dir"]
          }
        },
        {
          name: "read_file",
          description: "Read a text file",
          inputSchema: {
            type: "object",
            properties: {
              path: { type: "string", description: "File path" }
            },
            required: ["path"]
          }
        }
      ]
    }
  });
}

async function handleCallTool(id, params = {}) {
  const { name, arguments: args = {} } = params;

  try {
    if (name === "list_dir") {
      const dir = args.dir || ".";
      const entries = await fs.promises.readdir(dir);
      send({
        jsonrpc: "2.0",
        id,
        result: {
          content: [
            {
              type: "text",
              text: JSON.stringify(entries, null, 2)
            }
          ]
        }
      });
      return;
    }

    if (name === "read_file") {
      const filePath = args.path;
      const content = await fs.promises.readFile(filePath, "utf8");
      send({
        jsonrpc: "2.0",
        id,
        result: {
          content: [
            {
              type: "text",
              text: content
            }
          ]
        }
      });
      return;
    }

    send({
      jsonrpc: "2.0",
      id,
      error: {
        code: -32601,
        message: `Unknown tool: ${name}`
      }
    });
  } catch (err) {
    send({
      jsonrpc: "2.0",
      id,
      error: {
        code: -32000,
        message: err.message || String(err)
      }
    });
  }
}

rl.on("line", async (line) => {
  if (!line.trim()) return;

  let msg;
  try {
    msg = JSON.parse(line);
  } catch {
    return;
  }

  const { id, method, params } = msg;

  if (method === "initialize") {
    send({
      jsonrpc: "2.0",
      id,
      result: {
        serverInfo: {
          name: "mcp-fs-tools",
          version: "0.1.0"
        },
        capabilities: {
          tools: {}
        }
      }
    });
    return;
  }

  if (method === "list_tools") {
    listTools(id);
    return;
  }

  if (method === "call_tool") {
    await handleCallTool(id, params);
    return;
  }
});

console.error("mcp-fs-tools server listening on stdio");
