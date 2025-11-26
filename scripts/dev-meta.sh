#!/usr/bin/env bash

set -e

echo "=== META PRIME DEV ENV STARTING ==="

PROJECT_ROOT="$( cd "$( dirname "${BASH_SOURCE[0]}" )/.." >/dev/null 2>&1 && pwd )"
export PROJECT_ROOT

#####################################
# 1. ENV + sanity checks
#####################################

source $PROJECT_ROOT/.env

if [ -z "$SUPABASE_SERVICE_ROLE_KEY" ]; then
  echo "ERROR: Supabase env not configured." && exit 1
fi

if [ -z "$MCP_BRIDGE_URL" ]; then
  export MCP_BRIDGE_URL="http://127.0.0.1:8081"
fi

if [ -z "$LANGGRAPH_API_URL" ]; then
  echo "WARNING: LANGGRAPH_API_URL not configured."
  echo "If running LangGraph locally, set it to http://127.0.0.1:8082"
fi

#####################################
# 2. Start MCP Bridge
#####################################

echo ""
echo "Starting MCP Bridge..."
cd $PROJECT_ROOT/meta/mcp-bridge
npm install --silent > /dev/null
nohup node index.js > bridge.log 2>&1 &
BRIDGE_PID=$!
sleep 1

echo "MCP Bridge running at $MCP_BRIDGE_URL"

#####################################
# 3. Start Local MCP Servers
#####################################

echo ""
echo "Starting MCP servers..."

cd $PROJECT_ROOT/meta/mcp-servers

for server in $(ls); do
  if [[ -d "$server" ]]; then
    cd $server
    npm install --silent > /dev/null
    nohup node index.js > mcp-$server.log 2>&1 &
    echo " - MCP Server: $server started"
    cd ..
  fi
done

#####################################
# 4. Start LangGraph (optional local fallback)
#####################################

if [[ "$LANGGRAPH_LOCAL" == "true" ]]; then
  echo ""
  echo "Starting LangGraph locally..."
  cd $PROJECT_ROOT/meta/langgraph-local
  python3 -m venv .venv
  source .venv/bin/activate
  pip install -r requirements.txt --quiet
  nohup uvicorn main:app --host 0.0.0.0 --port 8082 > langgraph.log 2>&1 &
  echo "LangGraph running on http://127.0.0.1:8082"
fi

#####################################
# 5. Ensure sample agents exist
#####################################

echo ""
echo "Seeding Supabase Agents..."
cd $PROJECT_ROOT/meta/scripts

node << 'EOF'
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

const agents = [
  {
    slug: "local-mcp-sample",
    name: "Local Tools",
    provider: "mcp",
    runtime_type: "mcp",
    status: "active",
    endpoint_url: "ws://localhost:9001"
  }
];

async function seed() {
  for (const a of agents) {
    await supabase.from("agents").upsert(a, { onConflict: "slug" });
  }
  console.log("Agents seeded.");
  process.exit(0);
}

seed();
EOF

#####################################
# 6. Start Agent Panel
#####################################

echo ""
echo "Starting Agent Panel..."
cd $PROJECT_ROOT/meta/agent-panel
npm install --silent > /dev/null
npm run dev > panel.log 2>&1 &
PANEL_PID=$!

#####################################
# 7. Final status
#####################################

echo ""
echo "=== META PRIME DEV ENV RUNNING ==="
echo ""
echo "MCP Bridge PID:        $BRIDGE_PID"
echo "Agent Panel PID:       $PANEL_PID"
echo ""
echo "Open:"
echo "  http://localhost:3000/dashboard"
echo ""
echo "To stop everything:"
echo "  pkill -f mcp-bridge || true"
echo "  pkill -f mcp-servers || true"
echo "  pkill -f langgraph || true"
echo "  pkill -f next || true"
echo ""
echo "Logs:"
echo "  meta/mcp-bridge/bridge.log"
echo "  meta/mcp-servers/*/*.log"
echo "  meta/langgraph-local/langgraph.log"
echo "  meta/agent-panel/panel.log"
echo ""
echo "==================================="
