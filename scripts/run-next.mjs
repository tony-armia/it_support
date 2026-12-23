import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);
const nextBin = require.resolve("next/dist/bin/next");
const args = process.argv.slice(2);
const subcommand = args[0];

// Use the official WASM SWC fallback + Webpack only on Windows (where local
// Application Control may block the native @next/swc-win32-x64-msvc binary) or
// when explicitly requested via FORCE_WASM_SWC=1. Linux environments such as
// Vercel and GitHub Actions use Next.js's fast native SWC binary directly.
const useWasmFallback =
  process.platform === "win32" || process.env.FORCE_WASM_SWC === "1";

const env = { ...process.env };

if (useWasmFallback) {
  if (
    (subcommand === "dev" || subcommand === "build") &&
    !args.includes("--webpack") &&
    !args.includes("--turbopack")
  ) {
    args.push("--webpack");
  }

  if (!env.NEXT_TEST_WASM_DIR) {
    env.NEXT_TEST_WASM_DIR = path.dirname(
      require.resolve("@next/swc-wasm-nodejs/package.json")
    );
  }
}

const child = spawn(process.execPath, [nextBin, ...args], {
  stdio: "inherit",
  env,
});

child.on("exit", (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
  } else {
    process.exit(code ?? 1);
  }
});
