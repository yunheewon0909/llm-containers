// Shares the openclaw container's network. OpenClaw accepts some local
// services only on 127.0.0.1, so these ports are handed on to edge, which
// decides what is allowed.
import net from "node:net";
for (const port of [1234, 1235, 8080, 8931]) {
  net.createServer((c) => {
    const up = net.connect(port, "edge");
    c.on("error", () => up.destroy());
    up.on("error", () => c.destroy());
    c.pipe(up).pipe(c);
  }).listen(port, "127.0.0.1");
}
