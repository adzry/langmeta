import type { ReactNode } from "react";
import "./globals.css";

export const metadata = {
  title: "Agent Panel",
  description: "Meta Prime local agent dashboard",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-slate-950 text-slate-50 min-h-screen">
        <div className="min-h-screen flex flex-col">
          <header className="border-b border-slate-800 bg-slate-900/70 backdrop-blur px-6 py-4 flex items-center justify-between">
            <div className="flex items-center gap-2 font-semibold tracking-tight">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-emerald-500 text-slate-950 text-sm font-bold">
                MP
              </span>
              <span>Meta Prime Agent Panel</span>
            </div>
            <div className="text-xs text-slate-400">
              Local MCP • LangGraph • Supabase
            </div>
          </header>
          <main className="flex-1 px-6 py-6 max-w-6xl w-full mx-auto">{children}</main>
          <footer className="border-t border-slate-900 px-6 py-3 text-xs text-slate-500 flex justify-between">
            <span>Meta Prime Dev Environment</span>
            <span>Open `scripts/dev-meta.sh` to tweak startup.</span>
          </footer>
        </div>
      </body>
    </html>
  );
}
