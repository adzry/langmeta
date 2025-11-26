#!/usr/bin/env node

// Minimal MCP-style JSON-RPC server for Python utilities over stdio.

import { spawn } from "child_process";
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
          name: "python_eval",
          description: "Evaluate a small Python expression (read-only)",
          inputSchema: {
            type: "object",
            properties: {
              code: {
                type: "string",
                description: "Python expression, e.g. '1 + 2'"
              }
            },
            required: ["code"]
          }
        }
      ]
    }
  });
}

function runPython(code) {
  return new Promise((resolve, reject) => {
    const proc = spawn("python3", ["-c", `print(${code})`], {
      stdio: ["ignore", "pipe", "pipe"]
    });

    let out = "";
    let err = "";

    proc.stdout.on("data", (d) => (out += d.toString()));
    proc.stderr.on("data", (d) => (err += d.toString()));

    proc.on("close", (code) => {
      if (code === 0) {
        resolve(out.trim());
      } else {
        reject(new Error(err || `python exited with code ${code}`));
      }
    });
  });
}

async function handleCallTool(id, params = {}) {
  const { name, arguments: args = {} } = params;

  try {
    if (name === "python_eval") {
      const result = await runPython(args.code);
      send({
        jsonrpc: "2.0",
        id,
        result: {
          content: [
            {
              type: "text",
              text: result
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
          name: "mcp-python-tools",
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

console.error("mcp-python-tools server listening on stdio");
