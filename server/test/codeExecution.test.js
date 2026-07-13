import assert from "node:assert/strict";
import test from "node:test";
import mongoose from "mongoose";
import CodeSubmission from "../src/models/CodeSubmission.js";
import { dockerArguments, runtimeConfigs, validateExecutionRequest } from "../src/services/dockerExecutionService.js";
import { ExecutionQueue } from "../src/services/executionQueue.js";

test("submission model stores source, metrics, complexity and execution status", () => {
  const submission = new CodeSubmission({ user: new mongoose.Types.ObjectId(), problem: new mongoose.Types.ObjectId(), problemTitle: "Two Sum", language: "python", code: "print(1)", status: "accepted", executionTimeMs: 12, memoryKb: 1024, complexityNotes: "O(1)" });
  assert.equal(submission.validateSync(), undefined);
});

test("execution validation rejects unsupported languages and oversized payloads", () => {
  assert.throws(() => validateExecutionRequest({ language: "bash", code: "echo unsafe" }), /Unsupported/);
  assert.throws(() => validateExecutionRequest({ language: "python", code: "x".repeat(50_001) }), /50 KB/);
  assert.throws(() => validateExecutionRequest({ language: "python", code: "" }), /required/);
});

test("docker invocation enforces network, privilege, CPU, RAM and PID isolation", () => {
  const args = dockerArguments(runtimeConfigs.python, "/safe/random-dir");
  assert.deepEqual(args.slice(0, 5), ["run", "--rm", "--network", "none", "--cpus"]);
  assert.ok(args.includes("128m"));
  assert.ok(args.includes("no-new-privileges"));
  assert.ok(args.includes("ALL"));
  assert.ok(args.includes("64"));
  assert.ok(args.includes("65534:65534"));
  assert.equal(args.some((value) => value.includes("user supplied")), false);
});

test("bounded queue never exceeds configured concurrency", async () => {
  const queue = new ExecutionQueue({ concurrency: 1, maxPending: 2 });
  let active = 0; let peak = 0;
  const task = () => queue.add(async () => { active += 1; peak = Math.max(peak, active); await new Promise((resolve) => setTimeout(resolve, 5)); active -= 1; });
  await Promise.all([task(), task(), task()]);
  assert.equal(peak, 1);
  assert.deepEqual(queue.stats(), { active: 0, pending: 0, capacity: 2 });
});
