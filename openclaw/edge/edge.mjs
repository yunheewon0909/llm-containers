// The only way in or out of the openclaw container.
//   :18789  Mac -> OpenClaw gateway (raw TCP)
//   :1234   LM Studio, inference and model list/load only
//   :1235   the same, with OpenClaw's "kev-latest" (the injection judge) renamed
//           to the LM Studio model id
//   :8080   SearXNG
//   :8931   Craft bridge on the Mac
//   :3128   web proxy: public addresses on ports 80 and 443 only
import http from "node:http";
import net from "node:net";
import dns from "node:dns/promises";

const MAC = "host.docker.internal";
const { LM_API_TOKEN = "", LM_PORT = "1234", CRAFT_BRIDGE_TOKEN = "" } = process.env;
const log = (...a) => console.log(new Date().toISOString(), ...a);

// LM Studio's /api/v1/chat and /v1/responses can run MCP servers on the Mac,
// so they are left out on purpose.
const LM_ALLOWED = [
  ["GET", /^\/(?:v1|api\/v[01])\/models(?:\/[^?]*)?(?:\?.*)?$/],
  ["POST", /^\/v1\/(?:messages|chat\/completions|completions|embeddings)$/],
  ["POST", /^\/api\/v1\/models\/load$/],
];
// The same goes for a request body that asks LM Studio to use MCP servers.
const asksForMcp = (b) => "mcp_servers" in b || "integrations" in b || "plugins" in b
  || (Array.isArray(b.tools) && b.tools.some((t) => /mcp|plugin/i.test(String(t?.type ?? ""))));
const services = {
  1234: { host: MAC, port: +LM_PORT, token: LM_API_TOKEN, allow: LM_ALLOWED, models: {} },
  1235: { host: MAC, port: +LM_PORT, token: LM_API_TOKEN, allow: [["POST", /^\/v1\/(?:systemone|chat\/completions)$/]], models: { "kev-latest": "kev-4b", kev: "kev-4b" } },
  8080: { host: "searxng", port: 8080, allow: [["GET", /^\/(?:search|config|healthz)?(?:\?.*)?$/], ["POST", /^\/search$/]] },
  8931: { host: MAC, port: 8931, token: CRAFT_BRIDGE_TOKEN, allow: [["POST", /^\/[a-z]+$/], ["DELETE", /^\/[a-z]+$/], ["GET", /^\/[a-z]+$/]] },
};

function forward(port, req, res) {
  const s = services[port];
  const path = req.url;
  if (s.allow && !s.allow.some(([m, re]) => m === req.method && re.test(path))) {
    log("deny", port, req.method, path.split("?")[0]);
    res.writeHead(403).end("blocked by edge\n");
    return;
  }
  const headers = { ...req.headers, host: `localhost:${s.port}` };
  delete headers["proxy-connection"];
  delete headers["proxy-authorization"];
  // Without a token here, the one entered in OpenClaw is passed on.
  if (s.token) {
    delete headers["x-api-key"];
    headers.authorization = `Bearer ${s.token}`;
  }
  const send = (body) => {
    const up = http.request({ host: s.host, port: s.port, method: req.method, path, headers }, (r) => {
      res.writeHead(r.statusCode, r.headers);
      r.pipe(res);
    });
    up.on("error", (e) => { log("upstream", port, e.code); if (!res.headersSent) res.writeHead(502); res.end(); });
    res.on("close", () => up.destroy());
    if (body) up.end(body); else req.pipe(up);
  };
  if (!s.models || req.method !== "POST") return send();

  // Model requests are read before they are passed on.
  const parts = [];
  req.on("data", (c) => parts.push(c)).on("end", () => {
    let json;
    try { json = JSON.parse(Buffer.concat(parts)); } catch {}
    if (!json || typeof json !== "object" || Array.isArray(json) || asksForMcp(json)) {
      log("deny", port, req.method, path, "body");
      res.writeHead(403).end("blocked by edge\n");
      return;
    }
    if (Object.hasOwn(s.models, json.model)) json.model = s.models[json.model];
    const body = Buffer.from(JSON.stringify(json));
    delete headers["transfer-encoding"];
    headers["content-length"] = body.length;
    send(body);
  });
}
for (const port of Object.keys(services)) http.createServer((q, s) => forward(port, q, s)).listen(+port, "0.0.0.0");

// --- Web proxy -------------------------------------------------------------
const blocked = new net.BlockList();
for (const [a, p] of [["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16],
  ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.0.2.0", 24], ["192.88.99.0", 24], ["192.168.0.0", 16],
  ["198.18.0.0", 15], ["198.51.100.0", 24], ["203.0.113.0", 24], ["224.0.0.0", 4], ["240.0.0.0", 4]]) blocked.addSubnet(a, p, "ipv4");

// IPv4 only: one address family, one rule set. The checked address is the one
// used to connect, so DNS cannot change between the check and the connection.
async function publicAddress(host) {
  const list = net.isIPv4(host) ? [host] : net.isIPv6(host) ? [] : await dns.resolve4(host);
  if (!list.length || list.some((ip) => blocked.check(ip, "ipv4"))) throw new Error("not a public address");
  return list[0];
}
const split = (hostport, fallback) => {
  const u = new URL(`http://${hostport}`);
  return { host: u.hostname.toLowerCase(), port: +(u.port || fallback) };
};

const proxy = http.createServer(async (req, res) => {
  try {
    const u = new URL(req.url);
    const t = { host: u.hostname.toLowerCase(), port: +(u.port || 80) };
    if (u.protocol !== "http:" || t.port !== 80) throw new Error("port not allowed");
    const ip = await publicAddress(t.host);
    const headers = { ...req.headers, host: u.host };
    delete headers["proxy-connection"];
    delete headers["proxy-authorization"];
    log("web", t.host, t.port);
    const up = http.request({ host: ip, port: 80, method: req.method, path: u.pathname + u.search, headers }, (r) => {
      res.writeHead(r.statusCode, r.headers);
      r.pipe(res);
    });
    up.on("error", () => { if (!res.headersSent) res.writeHead(502); res.end(); });
    res.on("close", () => up.destroy());
    req.pipe(up);
  } catch (e) {
    log("deny web", String(req.url).slice(0, 120).split("?")[0], e.message);
    res.writeHead(403).end("blocked by edge\n");
  }
});
proxy.on("connect", async (req, sock, head) => {
  sock.on("error", () => {});
  try {
    const t = split(req.url, 443);
    if (t.port !== 443 && t.port !== 80) throw new Error("port not allowed");
    const target = { host: await publicAddress(t.host), port: t.port };
    log("web", t.host, t.port);
    const up = net.connect(target, () => {
      sock.write("HTTP/1.1 200 Connection Established\r\n\r\n");
      if (head.length) up.write(head);
      up.pipe(sock).pipe(up);
    });
    up.on("error", () => sock.destroy());
    sock.on("close", () => up.destroy());
  } catch (e) {
    log("deny web", String(req.url).slice(0, 120), e.message);
    sock.end("HTTP/1.1 403 Forbidden\r\nContent-Length: 0\r\n\r\n");
  }
});
proxy.listen(3128, "0.0.0.0");

// --- Mac -> gateway --------------------------------------------------------
net.createServer((c) => {
  const up = net.connect(18789, "openclaw");
  c.on("error", () => up.destroy());
  up.on("error", () => c.destroy());
  c.pipe(up).pipe(c);
}).listen(18789, "0.0.0.0");

if (!LM_API_TOKEN) log("LM_API_TOKEN is empty: LM Studio will answer 401 if it requires a token");
log("edge ready");
