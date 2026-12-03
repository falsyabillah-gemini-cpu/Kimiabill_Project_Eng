import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { bundle } from "@remotion/bundler";
import { renderMedia, selectComposition } from "@remotion/renderer";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REMOTION_ROOT = path.resolve(__dirname, "..");

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a.startsWith("--") && i + 1 < argv.length) {
      args[a.slice(2)] = argv[i + 1];
      i += 1;
    }
  }
  return args;
}

function findBrowserExecutable(explicitPath) {
  const candidates = [
    explicitPath,
    process.env.REMOTION_BROWSER_EXECUTABLE,
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
  ].filter(Boolean);
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return undefined;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.props || !args.out) {
    console.error("Usage: node render.mjs --props <props.json> --out <out.mp4> [--crf 20]");
    process.exit(2);
  }

  const inputProps = JSON.parse(fs.readFileSync(args.props, "utf8"));
  const outPath = path.resolve(args.out);
  const crf = Number(args.crf || 20);
  const browserExecutable = findBrowserExecutable(args.browser);

  const entryPoint = path.join(REMOTION_ROOT, "src", "index.ts");
  const cacheDir = path.join(REMOTION_ROOT, ".bundle-cache");

  const getLatestMtimeMs = (dir) => {
    let maxM = 0;
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) {
        maxM = Math.max(maxM, getLatestMtimeMs(full));
      } else {
        maxM = Math.max(maxM, fs.statSync(full).mtimeMs);
      }
    }
    return maxM;
  };

  let serveUrl;
  const cachedIndex = path.join(cacheDir, "index.html");
  const cacheFresh =
    fs.existsSync(cachedIndex) &&
    args["use-cache"] !== "false" &&
    fs.statSync(cachedIndex).mtimeMs >= getLatestMtimeMs(path.join(REMOTION_ROOT, "src"));

  if (cacheFresh) {
    serveUrl = cacheDir;
  } else {
    serveUrl = await bundle({
      entryPoint,
      outDir: cacheDir,
      onProgress: () => {},
    });
  }

  const composition = await selectComposition({
    serveUrl,
    id: "BillExplainsShorts",
    inputProps,
    ...(browserExecutable ? { browserExecutable } : {}),
  });

  fs.mkdirSync(path.dirname(outPath), { recursive: true });

  await renderMedia({
    composition,
    serveUrl,
    codec: "h264",
    crf,
    pixelFormat: "yuv420p",
    outputLocation: outPath,
    inputProps,
    concurrency: Number(args.concurrency || 2),
    offthreadVideoThreads: 1,
    timeoutInMilliseconds: 60000,
    ...(browserExecutable ? { browserExecutable } : {}),
    chromiumOptions: {
      enableMultiProcessOnLinux: true,
    },
  });

  console.log(`[remotion] Rendered ${outPath} (${composition.width}x${composition.height}@${composition.fps}fps)`);
}

main().catch((err) => {
  console.error("[remotion] Fatal render error:", err);
  process.exit(1);
});
