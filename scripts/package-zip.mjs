import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const distDir = path.join(rootDir, "dist");
const distManifestPath = path.join(distDir, "manifest.json");
const pkgPath = path.join(rootDir, "package.json");

if (!existsSync(distManifestPath)) {
  throw new Error("dist/manifest.json not found. Run npm run build first.");
}

const manifest = JSON.parse(readFileSync(distManifestPath, "utf8"));
const pkg = JSON.parse(readFileSync(pkgPath, "utf8"));

if (manifest.version !== pkg.version) {
  throw new Error(
    `Version mismatch: manifest.json is ${manifest.version}, package.json is ${pkg.version}.`
  );
}

const zipName = `meitei-mayek-extension-${manifest.version}.zip`;
const zipPath = path.join(rootDir, zipName);

rmSync(zipPath, { force: true });

execFileSync("zip", ["-r", "-X", zipPath, ".", "-x", "*.DS_Store", "__MACOSX/*"], {
  cwd: distDir,
  stdio: "inherit",
});

const rawEntries = execFileSync("unzip", ["-Z1", zipPath], { encoding: "utf8" });
const entries = rawEntries
  .split("\n")
  .map((line) => line.trim())
  .filter(Boolean);

if (!entries.includes("manifest.json")) {
  throw new Error(`Archive ${zipName} does not contain manifest.json at the root.`);
}

const forbiddenPrefixes = ["dist/", "src/", "node_modules/", "tests/", "docs/", "assets/", "scripts/"];
for (const entry of entries) {
  if (forbiddenPrefixes.some((prefix) => entry.startsWith(prefix))) {
    throw new Error(`Unexpected dev or nested path in archive: ${entry}`);
  }
  if (entry.endsWith(".DS_Store") || entry.startsWith("__MACOSX/")) {
    throw new Error(`Unexpected macOS metadata entry in archive: ${entry}`);
  }
}

console.log(`Packaged ${zipName} (${entries.length} entries, manifest.json at archive root).`);
