// Runs on the Mac. Lets the openclaw container use the Craft apps, and nothing
// else: each URL path starts one fixed command from apps.json. There is no way
// to pass a command, an argument, or a folder in a request.
import http from "node:http";
import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { randomUUID, timingSafeEqual } from "node:crypto";
import { readFileSync, realpathSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const here = import.meta.dirname;
const env = Object.fromEntries(readFileSync(join(here, "../.env"), "utf8").split("\n")
  .map((l) => l.match(/^([A-Z_]+)=(.*)$/)).filter(Boolean).map((m) => [m[1], m[2]]));
const TOKEN = env.CRAFT_BRIDGE_TOKEN;
if (!TOKEN || TOKEN.length < 32) throw new Error("CRAFT_BRIDGE_TOKEN is missing: run scripts/setup.sh");
const SHARED = realpathSync(env.OPENCLAW_SHARED_DIR);
if (!statSync(SHARED).isDirectory() || SHARED === "/" || homedir().startsWith(SHARED)) throw new Error(`Refusing to share ${SHARED}`);

const apps = JSON.parse(readFileSync(join(here, "apps.json"), "utf8"));
const PORT = 8931, MAX_BODY = 64 << 20, MAX_SESSIONS = 99, IDLE_MS = 10 * 60e3;
const sessions = new Map();
const log = (...a) => console.log(new Date().toISOString(), ...a);

const authorized = (req) => {
  const got = Buffer.from(req.headers.authorization ?? ""), want = Buffer.from(`Bearer ${TOKEN}`);
  return got.length === want.length && timingSafeEqual(got, want);
};

function start(app) {
  const args = apps[app].map((a) => a.replace("{SHARED}", SHARED));
  const child = spawn(join(homedir(), ".local/bin", `${app}-cli`), args, {
    cwd: SHARED, stdio: ["pipe", "pipe", "ignore"],
    env: { HOME: homedir(), PATH: "/usr/bin:/bin", TMPDIR: process.env.TMPDIR ?? "/tmp", LANG: "en_US.UTF-8" },
  });
  const s = { id: randomUUID(), app, child, waiting: new Map(), used: Date.now() };
  const end = () => {
    if (!sessions.delete(s.id)) return;
    for (const w of s.waiting.values()) w({ error: { code: -32000, message: `${app} stopped` } });
    log("end", app);
  };
  child.on("error", end).on("exit", end);
  child.stdin.on("error", () => {});
  createInterface({ input: child.stdout }).on("line", (line) => {
    let m;
    try { m = JSON.parse(line); } catch { return; }
    if (m.method && m.id !== undefined) { // The app asks the client something: not supported.
      child.stdin.write(JSON.stringify({ jsonrpc: "2.0", id: m.id, error: { code: -32601, message: "not supported" } }) + "\n");
    } else if (m.id !== undefined && s.waiting.has(m.id)) {
      const w = s.waiting.get(m.id);
      s.waiting.delete(m.id);
      w(m);
    }
  });
  sessions.set(s.id, s);
  log("start", app);
  return s;
}
const stop = (s) => { s.child.stdin.end(); setTimeout(() => s.child.kill(), 2000).unref(); };
setInterval(() => { for (const s of sessions.values()) if (!s.waiting.size && Date.now() - s.used > IDLE_MS) stop(s); }, 60e3).unref();

http.createServer(async (req, res) => {
  const send = (code, body, headers = {}) => {
    if (res.headersSent) return;
    res.writeHead(code, { "content-type": "application/json", ...headers });
    res.end(body === undefined ? undefined : JSON.stringify(body));
  };
  if (!authorized(req)) return send(401, { error: "unauthorized" });
  const app = req.url.slice(1);
  if (!Object.hasOwn(apps, app)) return send(404, { error: "unknown app" });
  const known = sessions.get(req.headers["mcp-session-id"]);
  const s0 = known?.app === app ? known : undefined;
  if (req.method === "DELETE") { if (s0) stop(s0); return send(s0 ? 200 : 404, {}); }
  if (req.method !== "POST") return send(405, { error: "method not allowed" });

  let size = 0;
  const parts = [];
  for await (const c of req) { if ((size += c.length) > MAX_BODY) return send(413, { error: "too large" }); parts.push(c); }
  let msg;
  try { msg = JSON.parse(Buffer.concat(parts)); } catch { return send(400, { error: "bad json" }); }
  if (!msg || Array.isArray(msg) || typeof msg !== "object") return send(400, { error: "one message per request" });

  let s = s0;
  if (msg.method === "initialize") {
    if (sessions.size >= MAX_SESSIONS) return send(503, { error: "too many sessions" });
    s = start(app);
  }
  if (!s) return send(req.headers["mcp-session-id"] ? 404 : 400, { jsonrpc: "2.0", id: msg.id ?? null, error: { code: -32000, message: "no session: initialize first" } });
  s.used = Date.now();
  if (msg.id === undefined || !msg.method) { s.child.stdin.write(JSON.stringify(msg) + "\n"); return send(202); }
  if (msg.method === "tools/call") log("call", app, msg.params?.name);
  const internal = randomUUID(); // Client ids may repeat; ours do not.
  s.waiting.set(internal, (m) => { s.used = Date.now(); send(200, { ...m, jsonrpc: "2.0", id: msg.id }, { "mcp-session-id": s.id }); });
  s.child.stdin.write(JSON.stringify({ ...msg, id: internal }) + "\n");
}).listen(PORT, "127.0.0.1", () => log(`craft bridge on 127.0.0.1:${PORT}, folder ${SHARED}, apps ${Object.keys(apps).join(" ")}`));

for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, () => { for (const s of sessions.values()) s.child.kill(); process.exit(0); });
