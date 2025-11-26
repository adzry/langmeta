"use client";

import { useEffect, useState } from "react";

type ServiceStatus = {
  name: string;
  description: string;
  target: string;
  status: "unknown" | "up" | "down";
};

const services: ServiceStatus[] = [
  {
    name: "MCP Bridge",
    description: "HTTP + WS bridge for local MCP servers.",
    target: "http://127.0.0.1:8081",
    status: "unknown",
  },
  {
    name: "LangGraph API",
    description: "Orchestrates your agents and tools.",
    target: process.env.NEXT_PUBLIC_LANGGRAPH_API_URL || "",
    status: "unknown",
  },
  {
    name: "Supabase",
    description: "Stores your agent configs and runs.",
    target: process.env.NEXT_PUBLIC_SUPABASE_URL || "",
    status: "unknown",
  },
];

function StatusPill({ status }: { status: ServiceStatus["status"] }) {
  const label =
    status === "up" ? "Online" : status === "down" ? "Offline" : "Checking";
  const color =
    status === "up"
      ? "bg-emerald-500/15 text-emerald-300 border-emerald-600/60"
      : status === "down"
      ? "bg-rose-500/10 text-rose-300 border-rose-600/60"
      : "bg-slate-800 text-slate-300 border-slate-700";

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium ${color}`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${
          status === "up"
            ? "bg-emerald-400"
            : status === "down"
            ? "bg-rose-400"
            : "bg-slate-400"
        }`}
      />
      {label}
    </span>
  );
}

export default function DashboardPage() {
  const [serviceStates, setServiceStates] = useState<ServiceStatus[]>(services);

  useEffect(() => {
    async function check() {
      const results = await Promise.all(
        serviceStates.map(async (svc) => {
          if (!svc.target) return { ...svc, status: "unknown" as const };
          try {
            const res = await fetch(svc.target, { method: "GET" });
            return { ...svc, status: res.ok ? ("up" as const) : ("down" as const) };
          } catch {
            return { ...svc, status: "down" as const };
          }
        })
      );
      setServiceStates(results);
    }

    check();
    const id = setInterval(check, 10_000);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="space-y-6">
      <section>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-50">
          Local Agent Workspace
        </h1>
        <p className="mt-2 text-sm text-slate-400 max-w-2xl">
          This dashboard gives you a single place to see whether your Meta Prime
          dev environment is healthy: MCP bridge, local MCP servers, LangGraph,
          and Supabase-backed agent configs.
        </p>
      </section>

      <section className="grid gap-4 md:grid-cols-3">
        {serviceStates.map((svc) => (
          <div
            key={svc.name}
            className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 shadow-sm shadow-slate-950/40 flex flex-col gap-3"
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-slate-100">
                  {svc.name}
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  {svc.description}
                </p>
              </div>
              <StatusPill status={svc.status} />
            </div>
            <div className="mt-1 text-[11px] text-slate-500 break-all">
              {svc.target || "No URL configured"}
            </div>
          </div>
        ))}
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
          <h3 className="text-sm font-semibold text-slate-100 mb-1">
            Getting started
          </h3>
          <p className="text-xs text-slate-400 mb-3">
            Use this panel during local development to confirm that all moving
            pieces are alive.
          </p>
          <ol className="list-decimal list-inside space-y-1.5 text-xs text-slate-300">
            <li>Fill out your `.env` file in the repo root.</li>
            <li>Run <code className="px-1 py-0.5 rounded bg-slate-800 text-[11px]">
              ./scripts/dev-meta.sh
            </code>.</li>
            <li>Keep this dashboard open while you iterate on agents.</li>
          </ol>
        </div>
        <div className="rounded-xl border border-emerald-700/60 bg-emerald-500/5 p-4">
          <h3 className="text-sm font-semibold text-emerald-200 mb-1">
            Next steps
          </h3>
          <ul className="list-disc list-inside space-y-1.5 text-xs text-emerald-100/90">
            <li>Wire additional MCP servers into `meta/mcp-servers/`.</li>
            <li>Expose richer LangGraph runs and traces here.</li>
            <li>Add per-agent configuration views, logs, and controls.</li>
          </ul>
        </div>
      </section>
    </div>
  );
}
