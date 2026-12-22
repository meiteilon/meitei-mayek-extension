import { cpSync, mkdirSync, rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const distDir = path.join(rootDir, "dist");

rmSync(distDir, { recursive: true, force: true });
mkdirSync(distDir, { recursive: true });

await build({
  entryPoints: {
    background: path.join(rootDir, "src", "background.js"),
    content: path.join(rootDir, "src", "content.js"),
    popup: path.join(rootDir, "src", "popup.js"),
    welcome: path.join(rootDir, "src", "welcome.js"),
  },
  outdir: distDir,
  bundle: true,
  format: "iife",
  platform: "browser",
  target: ["chrome114"],
  charset: "utf8",
  legalComments: "none",
});

cpSync(path.join(rootDir, "manifest.json"), path.join(distDir, "manifest.json"));
cpSync(path.join(rootDir, "icons"), path.join(distDir, "icons"), { recursive: true });
cpSync(path.join(rootDir, "fonts"), path.join(distDir, "fonts"), { recursive: true });
cpSync(path.join(rootDir, "src", "content.css"), path.join(distDir, "content.css"));
cpSync(path.join(rootDir, "src", "popup.html"), path.join(distDir, "popup.html"));
cpSync(path.join(rootDir, "src", "popup.css"), path.join(distDir, "popup.css"));
cpSync(path.join(rootDir, "src", "welcome.html"), path.join(distDir, "welcome.html"));
cpSync(path.join(rootDir, "src", "welcome.css"), path.join(distDir, "welcome.css"));

console.log("Built Meitei Mayek Reader extension into dist/");
