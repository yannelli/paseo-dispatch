import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync, readFileSync, utimesSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { load } from "./load.mjs";
const { Store, current, create, record } = load("../server/store.ts");
const { apply } = load("../server/changes.ts");
const { overdue, readPatch } = load("../server/patch.ts");

function setup(t) {
  const home = mkdtempSync(join(tmpdir(), "dispatch-"));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const folder = join(home, "automations/pr-attention");
  mkdirSync(join(folder, "reviews/project"), { recursive: true });
  mkdirSync(join(folder, "runs"));
  writeFileSync(join(folder, "runs/2026-12-24.md"),
    "## 2026-12-24 01:00 UTC\n- New or changed: 1.\n## 2026-12-23 01:00 UTC\n- Error: timeout");
  const state = { last_run: "2026-12-24T01:00:00Z", repos: ["yannelli/project"],
    act_now: ["yannelli/project#1"], reviewed: { "yannelli/project#1": "a" }, issues: {},
    discussions: {}, thread_notes: {}, resolved: [] };
  writeFileSync(join(folder, "reviews/project/1.md"),
    "# yannelli/project #1: Save imports\n- Author: team-member (branch)\n- Head: a\n" +
    "**Summary:** Imports persist. `add` is unchanged.\n**Risks:**\n1. Duplicates a `file`. Check permissions.\n**Suggested call:** Wait. Tests failed.");
  const file = join(folder, "state.json");
  writeFileSync(file, JSON.stringify(state));
  const root = join(home, ".paseo");
  return { store: new Store(home, root), home, root, folder, file, state };
}

test("imports the real Patch format without editing it; recovers stale data", async t => {
  const { store, file, state, root, home } = setup(t);
  const { items: [row], patch } = await store.transaction();
  assert.equal(row.summary, "Wait. Tests failed.");
  assert.deepEqual(row.review, { author: "team-member", head: "a", change: "Imports persist.", risks: ["Duplicates a file."] });
  assert.deepEqual(patch.runs.map(r => r.status), ["changed", "failed"]);
  await store.transaction(board => {
    const task = current(board.items, row.id, 1);
    task.status = "done";
    record(task, "Ryan", "Noted");
  });
  assert.deepEqual(JSON.parse(readFileSync(file)), state);
  const restart = new Store(home, root);
  assert.equal((await restart.transaction()).items[0].status, "done");
  await assert.rejects(restart.transaction(b => current(b.items, row.id, 1)), /changed/);
  writeFileSync(file, "{");
  utimesSync(file, 2, 2);
  t.mock.method(console, "error", () => {});
  const stale = await restart.transaction();
  assert.equal(stale.patch.stale, true);
  assert.equal(stale.items[0].status, "done");
  assert.match(stale.patch.error, /unavailable/);
  state.reviewed["yannelli/project#1"] = "b";
  writeFileSync(file, JSON.stringify(state));
  const next = await restart.transaction();
  assert.equal(next.items[0].summary, "Review pending");
  assert.equal(next.items[0].review, undefined);
  assert.equal(next.items[0].status, "inbox");
  assert.equal(next.items[0].revision, 3);
  assert.equal(next.patch.error, null);
});

test("stale Patch coverage blocks a confirmed reassignment", async t => {
  const { store, state, file } = setup(t);
  const { items: [row] } = await store.transaction(b => {
    Object.assign(b.items[0], { status: "working", owner: "Astra", agentId: "original" });
  });
  writeFileSync(file, JSON.stringify({ ...state, last_run: "2025-01-01T00:00:00Z" }));
  utimesSync(file, 2, 2);
  await assert.rejects(store.transaction(b => apply(b, { action: "assign", id: row.id, revision: row.revision,
    replaceAgentId: "original", agentId: "replacement" }, {}, store)), /Refresh Patch/);
  assert.equal(store.read().items[0].agentId, "original");
});

test("keeps the GitHub title beyond the short inbox label", t => {
  const { folder, state, file } = setup(t);
  const title = "fix: " + "project ".repeat(15) + "end";
  state.resolved = [{ key: "yannelli/project#3", state: "merged", at: "2026-12-22",
    url: "https://github.com/yannelli/project/pull/3", title }];
  writeFileSync(file, JSON.stringify(state));
  assert.equal(readPatch(folder).sources.at(-1).row.title, title);
});

test("isolates pi-rust rows and rejects unsafe references", t => {
  const { folder, state, file } = setup(t);
  state.discussions = { "yannelli/pi-rust#45": "a" };
  state.issues = { "yannelli/project#12": "b" };
  state.thread_notes["yannelli/project#12"] = "Confirm the target";
  state.resolved = [{ key: "yannelli/project#3", state: "merged", at: "2026-12-22",
    url: "https://example.com/untrusted", title: "Complete" }];
  writeFileSync(file, JSON.stringify(state));
  const rows = readPatch(folder).sources.map(s => s.row);
  assert.equal(rows.find(i => i.kind === "discussion").projectId, "pi-rust");
  assert.equal(rows.find(i => i.kind === "issue").summary, "Confirm the target");
  assert.equal(rows.find(i => i.status === "done").url, "https://github.com/yannelli/project/pull/3");
  state.act_now.push("yannelli/..#12");
  writeFileSync(file, JSON.stringify(state));
  assert.throws(() => readPatch(folder));
});

test("concurrent writes serialize and stale edits never advance a task", async t => {
  const { store } = setup(t);
  const task = create("pi-rust", "Ship", "Check CI", "user", "Ryan");
  await store.transaction(board => board.items.push(task));
  const update = () => store.transaction(board => record(current(board.items, task.id, 1), "Ryan", "Done"));
  const results = await Promise.allSettled([update(), update()]);
  assert.deepEqual(results.map(r => r.status), ["fulfilled", "rejected"]);
  assert.equal((await store.transaction()).items.at(-1).revision, 2);
});

test("overdue check allows weekends, daylight saving and a one hour grace period", () => {
  const friday = "2026-07-04T00:00:00Z";
  assert.equal(overdue(friday, new Date("2026-07-07T00:59:00Z")), false);
  assert.equal(overdue(friday, new Date("2026-07-07T01:00:00Z")), true);
  assert.equal(overdue("2026-12-24T01:00:00Z", new Date("2026-12-24T02:10:00Z")), false);
});
