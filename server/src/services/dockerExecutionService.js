import { spawn } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { performance } from "node:perf_hooks";

export const MAX_CODE_BYTES = 50_000;
export const MAX_INPUT_BYTES = 10_000;
export const EXECUTION_TIMEOUT_MS = Number(process.env.EXECUTION_TIMEOUT_MS) || 5000;
const MAX_OUTPUT_BYTES = 20_000;

export const runtimeConfigs = {
  javascript: {
    image: process.env.EXECUTION_IMAGE_JS || "node:22-alpine",
    file: "main.js",
    command: ["node", "/workspace/main.js"]
  },
  python: {
    image: process.env.EXECUTION_IMAGE_PYTHON || "python:3.13-alpine",
    file: "main.py",
    command: ["python", "-I", "/workspace/main.py"]
  },
  cpp: {
    image: process.env.EXECUTION_IMAGE_CPP || "gcc:14",
    file: "main.cpp",
    command: ["sh", "-lc", "g++ -O2 -std=c++20 /workspace/main.cpp -o /tmp/main && /tmp/main"]
  },
  java: {
    image: process.env.EXECUTION_IMAGE_JAVA || "eclipse-temurin:21-jdk-alpine",
    file: "Main.java",
    command: ["sh", "-lc", "javac -d /tmp /workspace/Main.java && java -cp /tmp Main"]
  }
};

export function validateExecutionRequest({ language, code = "", customInput = "" }) {
  if (!runtimeConfigs[language]) throw Object.assign(new Error("Unsupported language"), { status: 400 });
  if (!String(code).trim()) throw Object.assign(new Error("Code is required"), { status: 400 });
  if (Buffer.byteLength(code) > MAX_CODE_BYTES) throw Object.assign(new Error("Code exceeds 50 KB"), { status: 413 });
  if (Buffer.byteLength(customInput) > MAX_INPUT_BYTES)
    throw Object.assign(new Error("Input exceeds 10 KB"), { status: 413 });
}

export function dockerArguments(config, directory) {
  return [
    "run",
    "--rm",
    "--network",
    "none",
    "--cpus",
    "0.5",
    "--memory",
    "128m",
    "--memory-swap",
    "128m",
    "--pids-limit",
    "64",
    "--read-only",
    "--security-opt",
    "no-new-privileges",
    "--cap-drop",
    "ALL",
    "--tmpfs",
    "/tmp:rw,nosuid,size=32m",
    "--user",
    "65534:65534",
    "-i",
    "-v",
    `${directory}:/workspace:ro`,
    config.image,
    ...config.command
  ];
}

function classifyError(stderr, timedOut) {
  if (timedOut) return "time_limit_exceeded";
  if (/syntaxerror|compile|error:|javac/i.test(stderr)) return "compilation_error";
  return "runtime_error";
}

export async function executeInDocker(payload, { spawnProcess = spawn } = {}) {
  validateExecutionRequest(payload);
  const config = runtimeConfigs[payload.language];
  const directory = await mkdtemp(path.join(tmpdir(), "algomentor-exec-"));
  const started = performance.now();
  try {
    await writeFile(path.join(directory, config.file), payload.code, { mode: 0o444 });
    return await new Promise((resolve, reject) => {
      const child = spawnProcess("docker", dockerArguments(config, directory), {
        stdio: ["pipe", "pipe", "pipe"],
        env: { PATH: process.env.PATH }
      });
      let stdout = "",
        stderr = "",
        timedOut = false,
        outputLimited = false;
      const collect = (current, chunk) => {
        const next = current + chunk.toString();
        if (Buffer.byteLength(next) > MAX_OUTPUT_BYTES) {
          outputLimited = true;
          child.kill("SIGKILL");
          return next.slice(0, MAX_OUTPUT_BYTES);
        }
        return next;
      };
      child.stdout.on("data", (chunk) => {
        stdout = collect(stdout, chunk);
      });
      child.stderr.on("data", (chunk) => {
        stderr = collect(stderr, chunk);
      });
      child.on("error", (error) =>
        reject(
          Object.assign(new Error(error.code === "ENOENT" ? "Execution service is unavailable" : error.message), {
            status: 503
          })
        )
      );
      const timer = setTimeout(() => {
        timedOut = true;
        child.kill("SIGKILL");
      }, EXECUTION_TIMEOUT_MS);
      child.on("close", (exitCode) => {
        clearTimeout(timer);
        const elapsed = Math.round(performance.now() - started);
        const failed = exitCode !== 0 || timedOut || outputLimited;
        resolve({
          output: stdout,
          error: outputLimited ? `${stderr}\nOutput limit exceeded`.trim() : stderr,
          status: failed ? classifyError(stderr, timedOut) : "completed",
          executionTimeMs: elapsed,
          memoryKb: 0
        });
      });
      child.stdin.end(payload.customInput || "");
    });
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}
