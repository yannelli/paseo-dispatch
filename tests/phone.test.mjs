import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { load } from "./load.mjs";

const { Store, create, record } = load("../server/store.ts");
const { Phone } = load("../server/phone.ts");
const { phoneEdit } = load("../server/phone-board.ts");
const { apply } = load("../server/changes.ts");
const { attachAgents } = load("../server/agents.ts");

test("phone sync is opt-in, scoped, revision checked and revocable", async t => {
  const home = mkdtempSync(join(tmpdir(), "phone-"));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const store = new Store(home, join(home, ".paseo"));
  const [project, hidden] = store.projects;
  const item = create(project.id, "Confirm rollout", "Confirm", "agent", "Reviewer");
  Object.assign(item, { agentId: "reviewer", owner: "Reviewer", question: "Ready?", status: "decision" });
  await store.transaction(draft => draft.items.push(item, create(hidden.id, "Hidden", "", "user", "Owner")));
  const phone = new Phone(store);
  const path = join(store.dir, "phone", "snapshot.json");
  const read = () => JSON.parse(readFileSync(path, "utf8"));
  await phone.sync();
  assert(!existsSync(path));
  const grant = { fingerprint: "0".repeat(20), projects: [project.id], assignments: false };
  phone.configure({ previous: null, set: grant });
  await phone.sync();
  const { version, board } = read();
  const stamp = statSync(path, { bigint: true }).mtimeNs;
  const original = store.read().items;
  original.filter = assert.fail;
  try { await phone.sync(); }
  finally { delete original.filter; }
  assert.equal(statSync(path, { bigint: true }).mtimeNs, stamp);
  assert.equal(read().version, version);
  assert.equal(board.projects.length, 1);
  assert(!JSON.stringify(board).includes(home));
  assert.equal(board.items.length, 1);
  assert(!JSON.stringify(board).includes("Hidden"));
  const target = { id: item.id, projectId: project.id, revision: 1 };
  for (const change of [
    { ...target, action: "assign", agentId: "new" },
    { ...target, action: "assign", agentId: "other" },
    { ...target, action: "project", root: home },
    { ...target, action: "note", note: "x", projectId: hidden.id },
    { action: "create", projectId: hidden.id, title: "x" },
  ]) await assert.rejects(store.transaction(b => phoneEdit(store, b, grant, change)));
  const send = async (version, change, expires = Date.now() + 5000) => {
    const id = randomUUID();
    writeFileSync(join(store.dir, "phone", "edit.json"), JSON.stringify({ id, version, change, expires }), { mode: 0o600 });
    await phone.sync();
    assert.equal(read().receipt.id, id);
    return read().receipt.ok;
  };
  await store.transaction(b => record(b.items[0], "Reviewer", "Updated"));
  const answer = { ...target, action: "answer", note: "Yes" };
  assert(!await send(version, answer));
  assert(await send(read().version, { ...answer, revision: 2 }));
  assert.equal(store.read().items[0].status, "todo");
  const add = { action: "create", projectId: project.id, title: "Try again" };
  const nonce = read().version;
  assert(await send(nonce, add));
  assert(!await send(nonce, add));
  assert(!await send(read().version, add, Date.now() - 1));
  assert.equal(store.read().items.length, 3);
  assert.throws(() => phone.configure({ previous: null, set: grant }));
  phone.configure({ previous: grant, set: null });
  assert(!existsSync(join(store.dir, "phone", "lease.json")));
  await new Phone(store).sync();
  assert(!existsSync(path));
});

test("assignment requires a current connected project agent and sends no user text", async t => {
  const home = mkdtempSync(join(tmpdir(), "assign-"));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const store = new Store(home, join(home, ".paseo"));
  const project = store.projects[0];
  const grant = { fingerprint: "0".repeat(20), projects: [project.id], assignments: true };
  const row = create(project.id, "Secret title", "Secret summary", "user", "Owner");
  await store.transaction(b => { b.items.push(row); });
  const sent = [];
  const agent = { id: "connected", title: "Reviewer", cwd: project.roots[1], status: "idle" };
  const api = { agents: {
    create: assert.fail,
    list: async () => ({ entries: [{ agent }], pageInfo: {} }),
    ref: () => ({ refresh: async () => ({ agent }), send: async message => sent.push(message) }),
  } };
  const change = { action: "assign", id: row.id, revision: 1, projectId: project.id, agentId: agent.id, note: "Secret note" };
  const send = (value, access = grant) => store.transaction(b => phoneEdit(store, b, access, value, api));
  await assert.rejects(send(change));
  store.connected.add(agent.id);
  await assert.rejects(send(change, { ...grant, assignments: false }));
  await assert.rejects(send({ ...change, agentId: "new" }));
  await assert.rejects(send({ ...change, launch: {} }));
  await send(change);
  await assert.rejects(send(change));
  assert.equal(store.read().items[0].agentId, agent.id);
  assert.equal(sent.length, 1);
  assert(!sent[0].includes("Secret"));
});

test("a connected phone loses assignment choices and pending edits on project or global disable", async t => {
  const home = mkdtempSync(join(tmpdir(), "phone-"));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const store = new Store(home, join(home, "data"));
  const [project] = store.projects;
  const agent = { id: "editor", title: "Editor", cwd: project.roots[1], status: "idle" };
  let open;
  attachAgents({ addHook(name, cb) { if (name === "agent.open.before") open = cb; } }, store);
  await open({ request: { agentId: agent.id, cwd: agent.cwd, tools: [], capabilities: { tools: true, disabledTools: [] } } });
  const row = create(project.id, "Review schedule", "", "user", "Owner");
  await store.transaction(b => b.items.push(row));
  const phone = new Phone(store);
  const grant = { fingerprint: "F".repeat(20), projects: [project.id], assignments: true };
  phone.configure({ previous: null, set: grant });
  const sent = [];
  const save = patch => store.transaction(b => apply(b, { revision: b.accessRevision, ...patch }, {}, store));
  const mode = (mode, allowed = []) => save({ action: "projectAccess", projectId: project.id,
    access: { mode, allowed, publish: false, actions: false } });
  const global = enabled => save({ action: "agentTools", enabled });
  const list = async () => ({ entries: [{ agent }], pageInfo: {} });
  phone.api = { agents: { list, ref: () => ({ refresh: async () => ({ agent }), send: async msg => sent.push(msg) }) } };
  const snapshot = () => JSON.parse(readFileSync(join(store.dir, "phone/snapshot.json")));
  const change = { action: "assign", projectId: project.id, id: row.id, revision: 1, agentId: agent.id };
  const assign = async () => {
    const id = randomUUID();
    writeFileSync(join(store.dir, "phone/edit.json"), JSON.stringify({
      id, change, version: snapshot().version, expires: Date.now() + 5000,
    }), { mode: 0o600 });
    await phone.sync();
    assert.equal(snapshot().receipt.id, id);
    return snapshot().receipt.ok;
  };
  await phone.sync();
  assert.deepEqual(snapshot().board.projects[0].agents.map(a => a.id), [agent.id]);
  t.mock.method(console, "error", () => {});
  for (const disable of [() => mode("disabled"), () => mode("read"), () => mode("restricted", ["complete"]),
    () => mode("restricted", ["list", "progress"]), () => global(false)]) {
    await disable();
    assert.equal(await assign(), false);
    assert.deepEqual(snapshot().board.projects[0].agents, []);
    assert.equal(snapshot().board.items[0].revision, 1);
    assert.deepEqual(phone.configure({}).access, grant);
    await global(true);
    await mode("full");
    await phone.sync();
    assert.equal(snapshot().board.projects[0].agents.length, 1);
  }
  phone.api.agents.list = async () => { await global(false); return list(); };
  await phone.sync();
  assert.deepEqual(snapshot().board.projects[0].agents, []);
  assert.deepEqual(sent, []);
  phone.api.agents.list = list;
  await global(true);
  await mode("restricted", ["list", "complete"]);
  await phone.sync();
  assert.equal(await assign(), true);
  assert.equal(sent.length, 1);
  assert(!sent[0].includes("Use ask"));
  assert(!existsSync(join(store.dir, "switchboard")));
});
