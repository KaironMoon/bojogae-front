import { defineConfig, searchForWorkspaceRoot } from "vite";
import react from "@vitejs/plugin-react";
import { randomBytes } from "node:crypto";
import { realpathSync } from "node:fs";
import { readFile, readdir } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import process from "node:process";

// Ship PDF.js runtime assets (CMaps, standard fonts, WASM decoders, ICC profiles)
// so Korean text, scanned CCITTFax/JBIG2/JPEG2000 images, and CMYK PDFs render offline.
function pdfJsAssets() {
  const pkgRoot = dirname(createRequire(import.meta.url).resolve("pdfjs-dist/package.json"));
  const folders = [
    { source: "cmaps", target: "assets/pdfjs/cmaps/", match: name => name.endsWith(".bcmap") || name === "LICENSE" },
    { source: "standard_fonts", target: "assets/pdfjs/standard_fonts/", match: name => /\.(pfb|ttf)$/i.test(name) || name.startsWith("LICENSE") },
    { source: "wasm", target: "assets/pdfjs/wasm/", match: name => /\.(wasm|js)$/i.test(name) || name.startsWith("LICENSE") },
    { source: "iccs", target: "assets/pdfjs/iccs/", match: name => /\.icc$/i.test(name) || name.startsWith("LICENSE") },
  ].map(entry => ({ ...entry, dir: join(pkgRoot, entry.source) }));

  const listFiles = entry =>
    readdir(entry.dir).then(names => names.filter(entry.match));

  const contentTypeFor = name => {
    if (name.endsWith(".wasm")) return "application/wasm";
    if (name.endsWith(".js") || name.endsWith(".mjs")) return "application/javascript; charset=utf-8";
    return "application/octet-stream";
  };

  return {
    name: "pdfjs-runtime-assets",
    async configureServer(server) {
      const mounts = await Promise.all(
        folders.map(async entry => ({
          ...entry,
          names: new Set(await listFiles(entry)),
        })),
      );
      for (const mount of mounts) {
        server.middlewares.use(`${server.config.base}${mount.target}`, async (request, response, next) => {
          const name = request.url?.split("?")[0].replace(/^\/+/, "");
          if (!["GET", "HEAD"].includes(request.method) || !mount.names.has(name)) return next();
          try {
            const data = await readFile(join(mount.dir, name));
            response.setHeader("Content-Type", contentTypeFor(name));
            response.setHeader("Content-Length", data.length);
            response.end(request.method === "HEAD" ? undefined : data);
          } catch (error) {
            next(error);
          }
        });
      }
    },
    async generateBundle() {
      for (const entry of folders) {
        for (const name of await listFiles(entry)) {
          this.emitFile({
            type: "asset",
            fileName: `${entry.target}${name}`,
            source: await readFile(join(entry.dir, name)),
          });
        }
      }
    },
  };
}

const allowedFsRoots = [searchForWorkspaceRoot(process.cwd())];
try {
  const realNodeModules = realpathSync(join(process.cwd(), "node_modules"));
  allowedFsRoots.push(realNodeModules, dirname(realNodeModules));
} catch {
  // node_modules가 아직 없는 초기 환경에서는 기본 워크스페이스 루트만 허용한다.
}
if (process.env.LOCALAPPDATA) {
  allowedFsRoots.push(join(process.env.LOCALAPPDATA, "Bojogae", "LocalInfra"));
}

const buildId = `${Date.now().toString(36)}-${randomBytes(4).toString("hex")}`;

function buildVersionManifest(id) {
  const payload = JSON.stringify({ buildId: id });
  return {
    name: "bojogae-build-version-manifest",
    configureServer(server) {
      server.middlewares.use(`${server.config.base}version.json`, (request, response, next) => {
        if (!["GET", "HEAD"].includes(request.method)) return next();
        response.statusCode = 200;
        response.setHeader("Content-Type", "application/json; charset=utf-8");
        response.setHeader("Cache-Control", "no-store");
        response.setHeader("Content-Length", new TextEncoder().encode(payload).byteLength);
        response.end(request.method === "HEAD" ? undefined : payload);
      });
    },
    generateBundle() {
      this.emitFile({
        type: "asset",
        fileName: "version.json",
        source: payload,
      });
    },
  };
}

// Export only user-facing text from known screens, never JSX or configuration.
function supportGuide() {
  return {
    name: "support-guide",
    async generateBundle() {
      const page = path => readFile(join(process.cwd(), "src/pages", path), "utf8");
      const tour = await page("components/ReportHelpTour.jsx");
      const customers = await page("crm/CustomerReference.jsx");
      const history = await page("claims/ClaimHistory.jsx");
      const guide = {
        "보고서 만들기": Array.from(tour.matchAll(/message:\s*'([^'\n]+)'/g), m => m[1]),
        "고객관리 > 내 고객": customers.match(/상단 AI 입력창[^"\n]+/)?.[0],
        "보험금 청구 > 청구내역": ["팩스 발송 이력", "팩스 회신", "전송 확인증"].filter(s => history.includes(s)),
      };
      this.emitFile({ type: "asset", fileName: "help-guide.json", source: JSON.stringify(guide) });
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), supportGuide(), pdfJsAssets(), buildVersionManifest(buildId)],
  define: {
    __BOJOGAE_BUILD_ID__: JSON.stringify(buildId),
  },
  server: {
    port: 3301,
    strictPort: true,
    proxy: {
      "/s/": {
        target: "http://localhost:33801",
        changeOrigin: false,
      },
      "/api/": {
        target: "http://localhost:33801",
        changeOrigin: false,
      },
    },
    fs: {
      allow: [...new Set(allowedFsRoots)],
    },
  },
  resolve: {
    alias: {
      "@": "/src",
    },
  },
});
