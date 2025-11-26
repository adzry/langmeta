// Minimal Agent Panel stub HTTP server

import http from "http";

const PORT = 3000;

const server = http.createServer((req, res) => {
  if (req.url === "/dashboard") {
    res.writeHead(200, { "Content-Type": "text/html" });
    res.end("<h1>Agent Panel Dashboard</h1><p>Stub UI running.</p>");
  } else {
    res.writeHead(302, { Location: "/dashboard" });
    res.end();
  }
});

server.listen(PORT, () => {
  console.log(`Agent Panel stub listening on http://localhost:${PORT}/dashboard`);
});
