import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";

const DIST_ASSETS_DIR = join(process.cwd(), "apps", "web", "dist", "assets");
const WORLD_ASSETS_DIR = join(process.cwd(), "apps", "web", "public", "3d");
const MAX_CHUNK_GZIP_KB = 300;
const MAX_TOTAL_JS_GZIP_KB = 750;
const MAX_WORLD_ASSETS_BYTES = 1024 * 1024;

let files;
try {
  files = readdirSync(DIST_ASSETS_DIR).filter((name) => name.endsWith(".js"));
} catch (err) {
  console.error(`Bundle check failed: could not read ${DIST_ASSETS_DIR}. Run npm run build first.`);
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
}

let totalGzipBytes = 0;
const oversized = [];

for (const file of files) {
  const fullPath = join(DIST_ASSETS_DIR, file);
  const rawBytes = statSync(fullPath).size;
  const gzipBytes = gzipSync(readFileSync(fullPath)).length;
  totalGzipBytes += gzipBytes;
  const gzipKb = gzipBytes / 1024;
  console.log(`${file}: ${(rawBytes / 1024).toFixed(1)} KB raw / ${gzipKb.toFixed(1)} KB gzip`);
  if (gzipKb > MAX_CHUNK_GZIP_KB) {
    oversized.push(`${file} (${gzipKb.toFixed(1)} KB > ${MAX_CHUNK_GZIP_KB} KB)`);
  }
}

const totalGzipKb = totalGzipBytes / 1024;
console.log(`Total JS gzip: ${totalGzipKb.toFixed(1)} KB (limit ${MAX_TOTAL_JS_GZIP_KB} KB)`);

function directoryBytes(directory) {
  let total = 0;
  let entries;
  try {
    entries = readdirSync(directory, { withFileTypes: true });
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "ENOENT") return 0;
    throw error;
  }
  for (const entry of entries) {
    const fullPath = join(directory, entry.name);
    total += entry.isDirectory() ? directoryBytes(fullPath) : statSync(fullPath).size;
  }
  return total;
}

const worldAssetBytes = directoryBytes(WORLD_ASSETS_DIR);
console.log(`3D world assets: ${(worldAssetBytes / 1024).toFixed(1)} KB (limit ${(MAX_WORLD_ASSETS_BYTES / 1024).toFixed(0)} KB)`);

if (oversized.length > 0 || totalGzipKb > MAX_TOTAL_JS_GZIP_KB || worldAssetBytes > MAX_WORLD_ASSETS_BYTES) {
  if (worldAssetBytes > MAX_WORLD_ASSETS_BYTES) {
    console.error(`3D world assets exceed ${MAX_WORLD_ASSETS_BYTES / 1024} KB`);
  }
  if (oversized.length > 0) {
    console.error(`Oversized JS chunks: ${oversized.join(", ")}`);
  }
  if (totalGzipKb > MAX_TOTAL_JS_GZIP_KB) {
    console.error(`Total JS bundle exceeds ${MAX_TOTAL_JS_GZIP_KB} KB gzip`);
  }
  process.exit(1);
}

console.log("Bundle budget check passed.");
