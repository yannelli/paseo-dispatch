import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, utimesSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { load } from "./load.mjs";
const { Store, create } = load("../server/store.ts");
const { DispatchBridge } = load("../server/bridge.ts");
const { attachAgents } = load("../server/agents.ts");
const { apply, candidates } = load("../server/changes.ts");
const { initialAccess } = load("../shared/access.ts");
const { change } = load("../shared/dispatch.ts");

async function setup(t) {
  const home = mkdtempSync(join(tmpdir(), "dispatch-"));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const root = join(home, ".paseo");
  const store = new Store(home, root);
  const [other, project] = store.projects;
  const cwd = project.roots[1];
  const folder = other.roots[0];
  mkdirSync(cwd, { recursive: true });
  mkdirSync(join(folder, "runs"), { recursive: true });
  writeFileSync(join(folder, "state.json"), JSON.stringify({ last_run: new Date().toISOString(), repos: [],
    reviewed: {}, resolved: [], discussions: {}, issues: {}, thread_notes: {}, act_now: [] }));
  const row = create(project.id, "Review release", "Check CI", "user", "Owner");
  const privateRow = create(other.id, "private", "private", "user", "Owner");
  await store.transaction(b => b.items.push(row, privateRow));
  const save = patch => store.transaction(b => apply(b, change.parse({ revision: b.accessRevision, ...patch }), {}, store));
  const set = access => save({ action: "projectAccess", projectId: project.id, access: { ...initialAccess(), ...access } });
  let hook;
  attachAgents({ addHook(name, cb) { if (name === "agent.open.before") hook = cb; } }, store);
  const agent = { id: "one", title: "Agent", cwd };
  const open = () => hook({ request: { agentId: agent.id, cwd, tools: [],
    capabilities: { tools: true, disabledTools: [], appendSystemPrompt: true } } });
  const bridge = new DispatchBridge(store);
  const dir = join(store.dir, "switchboard");
  const file = join(dir, "board.json");
  const request = { project: project.id, itemId: row.id, revision: 1, action: "done" };
  async function send(input, uuid = randomUUID(), expired = false) {
    const path = join(dir, "requests", uuid + ".json");
    writeFileSync(path, JSON.stringify({ ...request, ...input }));
    if (expired) utimesSync(path, 2, 2);
    await bridge.poll();
    assert.equal(existsSync(path), false);
    return JSON.parse(readFileSync(join(dir, "replies", uuid + ".json")));
  }
  return { home, root, store, set, save, row, privateRow, agent, open, bridge, dir, file, send };
}

test("project and global controls survive restart and deny stale tools and assignments", async t => {
  const { home, root, store, set, save, agent, open, row } = await setup(t);
  const [list, update] = (await open()).tools;
  await set({ mode: "read" });
  const limited = await open();
  assert.deepEqual(limited.tools.map(tool => tool.name), ["dispatch_list"]);
  assert.doesNotMatch(limited.appendSystemPrompt[0], /dispatch_update/);
  assert.equal((await update.execute({ action: "claim", id: row.id, revision: 1 }, { agent })).isError, true);
  await assert.rejects(save({ action: "agentTools", enabled: false, revision: 0 }), /Access changed/);
  await assert.rejects(save({ action: "projectAccess", projectId: "missing", access: initialAccess("full") }), /not found/);
  const disable = set({ mode: "disabled" });
  const queued = list.execute({}, { agent });
  await disable;
  assert.equal((await queued).isError, true);
  assert.equal(await open(), undefined);
  assert.deepEqual(await candidates({}, store, row.projectId), []);
  await assert.rejects(save({ action: "assign", id: row.id, revision: 1, agentId: agent.id }), /disabled/);
  await set({ mode: "full" });
  await save({ action: "agentTools", enabled: false });
  assert.equal(await open(), undefined);
  assert.equal((await list.execute({}, { agent })).isError, true);
  const restart = new Store(home, root);
  assert.equal(restart.read().agentTools, false);
  assert.equal(restart.projects[1].access.mode, "full");
});

test("restricted updates cannot read results or bypass ask and icon controls", async t => {
  const { store, set, agent, open } = await setup(t);
  await set({ mode: "restricted", allowed: ["add"] });
  const { tools } = await open();
  assert.deepEqual(tools.map(tool => tool.name), ["dispatch_update"]);
  assert.deepEqual(tools[0].input.shape.action.options, ["add"]);
  const call = input => tools[0].execute(input, { agent });
  const add = { action: "add", title: "Fix labels", note: "Review" };
  const icon = { preset: "web" };
  for (const denied of [{ ...add, reason: "risk" }, { ...add, icon }, { action: "project_icon", icon }]) {
    assert.equal((await call(denied)).isError, true);
  }
  assert.equal((await call(add)).structuredContent, undefined);
  const disable = set({ mode: "disabled" });
  await assert.rejects(call({ ...add, title: "Blocked" }), /Outside/);
  await disable;
  assert.equal(store.read().items.length, 3);
});

test("snapshots require exact opt-in and expose only bounded item fields", async t => {
  const { set, bridge, dir, file, send, privateRow } = await setup(t);
  bridge.publish();
  assert.equal(existsSync(dir), false);
  await set({ publish: true });
  bridge.publish();
  assert.equal(statSync(dir).mode & 0o777, 0o700);
  assert.equal(statSync(file).mode & 0o777, 0o600);
  const data = readFileSync(file, "utf8");
  assert.doesNotMatch(data, /private|roots|agentId|tokens/);
  assert.equal(JSON.parse(data).items.length, 1);
  assert.equal(JSON.parse(data).items[0].actions, false);
  assert.ok(JSON.parse(data).updatedAt > 0);
  assert.equal((await send({})).ok, false);
  await set({ publish: true, actions: true });
  assert.equal((await send({ project: privateRow.projectId, itemId: privateRow.id })).ok, false);
  t.mock.method(console, "error", () => {});
  assert.equal((await send({ itemId: privateRow.id })).ok, false);
  await set({});
  bridge.publish();
  assert.equal(existsSync(file), false);
  assert.equal((await send({})).ok, false);
});

test("owner answers and done serialize, deduplicate and reject stale and unsupported requests", async t => {
  const { store, set, bridge, send, file } = await setup(t);
  await store.transaction(b => Object.assign(b.items[0], { status: "decision", question: "Proceed?", reason: "risk",
    owner: "Agent", agentId: "one" }));
  await set({ publish: true, actions: true });
  bridge.publish();
  assert.equal(JSON.parse(readFileSync(file)).items[0].text, "Proceed?");
  assert.equal(JSON.parse(readFileSync(file)).items[0].actions, true);
  assert.equal((await send({}, randomUUID(), true)).ok, false);
  for (const input of [{ action: "assign" }, { action: "answer" }, { action: "answer", note: "a\nb" }, { agentId: "agent" }]) {
    assert.equal((await send(input)).ok, false);
  }
  const uuid = randomUUID();
  assert.deepEqual(await send({ action: "answer", note: "Use staging" }, uuid), { ok: true });
  assert.deepEqual(await send({ revision: 2 }, uuid), { ok: true });
  const item = store.read().items[0];
  assert.equal(item.revision, 2);
  assert.equal(item.status, "todo");
  assert.equal(item.history[0].text, "Use staging");
  assert.equal(item.agentId, null);
  assert.equal(item.question, undefined);
  assert.equal((await send({ action: "answer", note: "Retry", revision: 2 })).ok, false);
  t.mock.method(console, "error", () => {});
  assert.equal((await send({})).ok, false);
  assert.equal((await send({ revision: 2 })).ok, true);
  assert.equal(JSON.parse(readFileSync(file)).items[0].status, "done");
  assert.equal((await send({ revision: 3 })).ok, false);
});
