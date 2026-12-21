import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);
const nextBin = require.resolve("next/dist/bin/next");
const args = process.argv.slice(2);
const subcommand = args[0];

// WASM SWC bindings do not support Turbopack, so use Webpack for dev/build.
if (
  (subcommand === "dev" || subcommand === "build") &&
  !args.includes("--webpack") &&
  !args.includes("--turbopack")
) {
  args.push("--webpack");
}

// Point Next.js at the installed @next/swc-wasm-nodejs package because the
// native @next/swc-win32-x64-msvc binary is blocked by Windows Application Control
// on this machine, and Next.js 16.5.3's automatic WASM loader has a Windows path bug.
const env = { ...process.env };
if (!env.NEXT_TEST_WASM_DIR) {
  env.NEXT_TEST_WASM_DIR = path.dirname(
    require.resolve("@next/swc-wasm-nodejs/package.json")
  );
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
