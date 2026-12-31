# FilmCraft's official Linux command-line program, served over HTTP by the
# official Supergateway image. There is no ready-made FilmCraft image.

FROM node:lts-slim AS download
WORKDIR /download
# Takes the newest release and checks it against the checksum GitHub lists.
RUN node --input-type=module <<'EOF'
import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
const arch = { arm64: "aarch64", x64: "x86_64" }[process.arch];
const release = await (await fetch("https://api.github.com/repos/storytold/filmcraft/releases/latest")).json();
const asset = release.assets?.find((a) => a.name.endsWith(`-linux-${arch}.tar.gz`));
if (!asset) throw new Error(`no Linux ${arch} package in the newest release: ${release.message ?? release.tag_name}`);
const file = Buffer.from(await (await fetch(asset.browser_download_url)).arrayBuffer());
if (asset.digest !== "sha256:" + createHash("sha256").update(file).digest("hex")) throw new Error("checksum does not match");
writeFileSync("filmcraft.tar.gz", file);
console.log(asset.name, "checksum ok");
EOF
RUN tar xzf filmcraft.tar.gz --strip-components=1

FROM supercorp/supergateway:debian
COPY --from=download /download/bin/filmcraft-cli /usr/local/bin/filmcraft-cli
COPY --from=download /download/share/doc/filmcraft /usr/local/share/doc/filmcraft
RUN filmcraft-cli --version
