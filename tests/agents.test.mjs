import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { load } from "./load.mjs";
const { Store } = load("../server/store.ts");
const { attachAgents } = load("../server/agents.ts");
const { apply, candidates } = load("../server/changes.ts");
const { scopeFor } = load("../server/projects.ts");
const { change } = load("../shared/dispatch.ts");

async function setup(t) {
  const home = mkdtempSync(join(tmpdir(), "dispatch-"));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const store = new Store(home, join(home, ".paseo"));
  const root = join(home, "automations/pr-attention");
  const other = join(home, "workspace/pi-rust");
  for (const path of [join(root, "runs"), other, root + "-other"]) mkdirSync(path, { recursive: true });
  writeFileSync(join(root, "state.json"), JSON.stringify({ last_run: new Date().toISOString(), repos: [],
    reviewed: {}, resolved: [], discussions: {}, issues: {}, thread_notes: {}, act_now: [] }));
  let hook;
  attachAgents({ addHook(name, cb) { if (name === "agent.open.before") hook = cb; } }, store);
  const open = async (cwd, agentId = "one", override = {}, config = { tools: { enabled: true }, providers: {} }) => hook({ request: {
    purpose: "interactive", agentId, cwd, tools: [], appendSystemPrompt: ["prior"],
    capabilities: { tools: true, disabledTools: [], appendSystemPrompt: true }, ...override,
  } }, { paseo: { config: { get: async () => ({ config }) } } });
  const agent = { cwd: root, id: "one", title: "Agent A", status: "idle" };
  const session = await open(root);
  const [list, update] = session.tools;
  const call = input => update.execute(input, { agent });
  return { home, store, root, other, open, agent, session, call, list };
}

test("scope excludes siblings, escaped symlinks, history and disabled tools", async t => {
  const { store, session, root, other, open, call, list, agent } = await setup(t);
  assert.equal(session.appendSystemPrompt[0], "prior");
  for (const tool of session.tools) {
    assert.equal(load("zod").z.toJSONSchema(tool.input).type, "object");
  }
  assert.match(session.appendSystemPrompt[1], /dispatch_list/);
  assert.equal(await open(root + "-other"), undefined);
  symlinkSync(other, join(root, "external"));
  assert.equal(scopeFor(store.projects, join(root, "external")).id, "pi-rust");
  assert.equal(await open(root, "one", { purpose: "history" }), undefined);
  const limited = await open(root, "one", { capabilities: { tools: true, disabledTools: ["dispatch_update"] } });
  assert.deepEqual(limited.tools.map(t => t.name), ["dispatch_list"]);
  assert.equal((await list.execute({}, { agent: { ...agent, cwd: other } })).isError, true);
  assert.equal((await list.execute({}, { agent: { ...agent, id: "imposter" } })).isError, true);
  await store.transaction(b => apply(b, { action: "create", title: "private", projectId: "pi-rust" }));
  assert.equal((await list.execute({}, { agent })).structuredContent.total, 0);
  const secret = store.read().items[0];
  await assert.rejects(call({ action: "claim", id: secret.id, revision: 1 }), /not found/);
});

test("Pi registers scoped tools before MCP discovery and respects daemon and provider gates", async t => {
  const { root, open, store } = await setup(t);
  const pi = { provider: "pi", capabilities: { tools: false, disabledTools: [], mcpServers: false, appendSystemPrompt: true } };
  const session = await open(root, "pi-agent", pi);
  assert.deepEqual(session.tools.map(t => t.name), ["dispatch_list", "dispatch_update"]);
  assert.match(session.appendSystemPrompt[1], /mcp__paseo__dispatch_list/);
  assert.equal(store.connected.has("pi-agent"), true);
  assert.equal(await open(root, "pi-agent", pi, { tools: { enabled: false }, providers: {} }), undefined);
  assert.equal(store.connected.has("pi-agent"), false);
  const policy = paseoTools => ({ tools: { enabled: true }, providers: { pi: { paseoTools } } });
  assert.equal(await open(root, "pi-agent", pi, policy({ enabled: false })), undefined);
  const partial = await open(root, "pi-agent", pi, policy({ disabledTools: ["dispatch_update"] }));
  assert.deepEqual(partial.tools.map(t => t.name), ["dispatch_list"]);
  assert.doesNotMatch(partial.appendSystemPrompt[1], /dispatch_update/);
  assert.equal(store.connected.has("pi-agent"), false);
  assert.equal(await open(root, "other", { ...pi, provider: "other" }), undefined);
  assert.equal(await open(root + "-other", "pi-agent", pi), undefined);
  assert.equal(await open(root, "pi-agent", { ...pi, purpose: "history" }), undefined);
});

test("agents claim only once, ask a single question and wait for the owner", async t => {
  const { store, root, open, call, agent } = await setup(t);
  const added = { action: "add", title: "Check deployment", note: "Verify CI" };
  const { structuredContent: { id } } = await call(added);
  assert.equal((await call(added)).structuredContent.id, id);
  assert.equal(store.read().items.length, 1);
  await call({ action: "claim", id, revision: 1 });
  const other = (await open(root, "two")).tools[1];
  await assert.rejects(other.execute({ action: "complete", note: "ok", id, revision: 2 },
    { agent: { ...agent, id: "two" } }), /Only the assigned/);
  await call({ action: "ask", id, revision: 2, note: "Deploy to production? Recommend staging.", reason: "risk" });
  await assert.rejects(call({ action: "complete", note: "ok", id, revision: 3 }), /unavailable/);
  assert.equal(store.read().items[0].status, "decision");
  await store.transaction(b => apply(b, { action: "note", id, revision: 3, note: "Check first" }));
  assert.equal(store.read().items[0].question, "Deploy to production? Recommend staging.");
  await store.transaction(b => apply(b, { action: "move", id, revision: 4, note: "Staging only", status: "todo" }));
  assert.equal(store.read().items[0].question, undefined);
  await call({ action: "claim", id, revision: 5 });
  await call({ action: "complete", id, note: "Staging checked", revision: 6 });
  assert.equal(store.read().items[0].status, "done");
  await assert.rejects(call({ ...added, note: "too\nlong" }));
  assert.equal(change.safeParse({ action: "create", projectId: "patch", title: "x".repeat(101) }).success, false);
});

test("agent icons are scoped fallbacks and cannot replace an owner's project icon", async t => {
  const { home, store, other, agent, session, list, call } = await setup(t);
  const input = { action: "project_icon", icon: { preset: "web" } };
  assert.equal((await session.tools[1].execute(input, { agent: { ...agent, cwd: other } })).isError, true);
  await assert.rejects(call({ ...input, projectId: "pi-rust" }));
  await call(input);
  assert.deepEqual(store.projects[0].agentIcon, input.icon);
  assert.equal(store.projects[1].agentIcon, undefined);
  await assert.rejects(call(input), /already set/);
  const icon = { path: "M2 12 L12 2 L22 12 Z", color: "#dc4869" };
  const save = (revision, icon) => store.transaction(b => apply(b, { action: "projectIcon", projectId: "patch", revision, icon }));
  await assert.rejects(save(0, icon), /changed/);
  await save(1, icon);
  assert.equal((await list.execute({}, { agent })).structuredContent.projectIcon, "user");
  await assert.rejects(call(input), /already set/);
  const reloaded = new Store(home, join(home, ".paseo"));
  assert.deepEqual(reloaded.projects[0].icon, icon);
  assert.equal(reloaded.projects[0].iconRevision, 2);
  await save(2, null);
  assert.equal(store.projects[0].icon, undefined);
  assert.equal(store.projects[0].agentIcon, undefined);
});

test("resized images are revision-checked project overrides only", async t => {
  const { home, store, call } = await setup(t);
  const png = "iVBORw0KGgoAAAANSUhEUgAAAGAAAABgCAYAAADimHc4AAAA7UlEQVR42u3RQRHAIADAMEAfNpCJtiEjjzUKete5z/1GmKUD/q4BWAOwBmANwBqANQBrANYArAFYA7AGYA3AGoA1AGsA1gCsAVgDsAZgDcAagDUAawDWAKwBWAOwBmANwBqANQBrANYArAFYA7AGYA3AGoA1AGsA1gCsAVgDsAZgDcAagDUAawDWAKwBWAOwBmANwBqANQBrANYArAFYA7AGYA3AGoA1AGsA1gCsAVgDsAZgDcAagDUAawDWAKwBWAOwBmANwBqANQBrANYArAFYA7AGYA3AGoA1AGsA1gCsAVgDsAZgDcAagDUAe/2jAy0TUZ46AAAAAElFTkSuQmCC";
  const input = { action: "projectIcon", projectId: "patch", revision: 0 };
  const save = (icon, revision = 0) => store.transaction(b => apply(b, change.parse({ ...input, revision, icon })));
  for (const bad of ["https://example.com/image", "<svg/>", "data:image/png;base64," + png, png + "AAAA".repeat(17000)]) {
    assert.equal(change.safeParse({ ...input, icon: { png: bad } }).success, false);
  }
  for (const bad of [png.slice(0, -16), png.slice(0, 60) + "AAAA" + png.slice(64), png + "AAAA"]) {
    await assert.rejects(save({ png: bad }), /Invalid project icon/);
  }
  await assert.rejects(call({ action: "project_icon", icon: { png } }));
  assert.equal(change.safeParse({ action: "create", projectId: "patch", title: "Task", icon: { png } }).success, false);
  await save({ png });
  await assert.rejects(save(null), /changed/);
  const reloaded = new Store(home, join(home, ".paseo"));
  assert.deepEqual(reloaded.projects[0].icon, { png });
  assert.equal(reloaded.projects[1].icon, undefined);
  await save(null, 1);
  assert.equal(store.projects[0].icon, undefined);
});

test("task icons follow assignment and never control the decision lock", async t => {
  const { store, call, agent, root, open } = await setup(t);
  const input = { action: "add", title: "Check release dates", note: "Compare both dates.",
    kind: "todo", category: "maintenance", priority: "low" };
  await assert.rejects(call({ ...input, kind: "pr" }));
  await assert.rejects(call({ ...input, icon: { path: "<svg/>", color: "#dc4869" } }));
  const { structuredContent: task } = await call(input);
  assert.equal(task.kind, "todo");
  assert.equal(task.category, "maintenance");
  assert.equal(task.priority, "low");
  const { id } = task;
  const icon = { path: "M3 5 H21 V19 H3 Z", color: "#dc4869" };
  await call({ action: "claim", id, revision: 1, icon });
  const other = (await open(root, "two")).tools[1];
  await assert.rejects(other.execute({ action: "progress", id, revision: 2, note: "Edit", icon: { preset: "bug" } },
    { agent: { ...agent, id: "two" } }), /Only the assigned/);
  const { structuredContent: decision } = await call({ action: "ask", id, revision: 2,
    note: "Use Friday?", reason: "risk", priority: "high" });
  assert.equal(decision.status, "decision");
  assert.deepEqual(decision.icon, icon);
  assert.equal(decision.priority, "high");
  await assert.rejects(call({ action: "claim", id, revision: 3, icon: { preset: "data" } }), /unavailable/);
  assert.deepEqual(store.read().items[0].icon, icon);
});

test("handoff filters project, rechecks live cwd, queues and never sends contributor text", async t => {
  const { store, agent, other } = await setup(t);
  const sent = [];
  let fresh = { ...agent, cwd: other };
  const api = { agents: {
    list: async () => ({ entries: [{ agent }, { agent: { ...agent, id: "two", cwd: other } }], pageInfo: { hasMore: false } }),
    ref: () => ({ refresh: async () => ({ agent: fresh }), send: async (...args) => sent.push(args) }),
  } };
  assert.deepEqual((await candidates(api, store, "patch")).map(a => a.id), ["new", "one"]);
  await store.transaction(b => apply(b, { action: "create", title: "bad external text", projectId: "patch" }));
  const id = store.read().items[0].id;
  const assign = () => store.transaction(b => apply(b, { action: "assign", id, agentId: "one", revision: 1 }, api, store));
  await assert.rejects(assign(), /no longer available/);
  assert.equal(sent.length, 0);
  fresh = agent;
  await assign();
  assert.equal(store.read().items[0].agentId, agent.id);
  assert.deepEqual(sent[0][1], { activeTurnBehavior: "queue" });
  assert.doesNotMatch(sent[0][0], /bad external text/);
  await assert.rejects(assign(), /changed/);
  assert.equal(sent.length, 1);
});

test("reassign transfers ownership without releasing work or letting a copied prompt take it", async t => {
  const { store, agent, open, call, root, other } = await setup(t);
  const { structuredContent: { id } } = await call({ action: "add", title: "Review PR", note: "Keep the context." });
  await call({ action: "claim", id, revision: 1 });
  const replacement = { ...agent, id: "two", provider: "pi", title: "Dispatch assignment " + id };
  const [list, update] = (await open(root, replacement.id)).tools;
  const read = async () => (await list.execute({ id }, { agent: replacement })).structuredContent;
  const finish = (revision) => update.execute({ action: "complete", id, revision, note: "Reviewed" }, { agent: replacement });
  assert.equal((await read()).mine, false);
  await assert.rejects(update.execute({ action: "claim", id, revision: 2 }, { agent: replacement }), /Already claimed/);
  await assert.rejects(finish(2), /Only the assigned/);

  const api = { agents: {
    list: async () => ({ entries: [{ agent: replacement }], pageInfo: { hasMore: false } }),
    ref: () => ({ refresh: async () => ({ agent: replacement }), send: async () => { throw Error("Offline"); } }),
  } };
  const transfer = { action: "assign", id, revision: 2, agentId: "two", replaceAgentId: "one", note: "Save the review." };
  const send = (options = {}) => store.transaction(b => apply(b, change.parse({ ...transfer, ...options }), api, store));
  await assert.rejects(send({ replaceAgentId: undefined }), /current owner/);
  await assert.rejects(send({ replaceAgentId: "other" }), /current owner/);
  await assert.rejects(send({ agentId: "one" }), /different agent/);
  replacement.cwd = other;
  await assert.rejects(send(), /unavailable/);
  replacement.cwd = root;
  await assert.rejects(send(), /Offline/);
  assert.equal(store.read().items[0].agentId, "one");
  assert.equal(store.read().items[0].revision, 2);

  const delivered = [];
  api.agents.ref = () => ({ refresh: async () => ({ agent: replacement }), send: async (...args) => delivered.push(args) });
  const results = await Promise.allSettled([send(), send()]);
  assert.equal(results[0].status, "fulfilled");
  assert.match(results[1].reason.message, /changed/);
  assert.equal(delivered.length, 1);
  assert.deepEqual(delivered[0][1], { activeTurnBehavior: "queue" });
  assert.doesNotMatch(delivered[0][0], /Save the review|Keep the context/);
  const row = await read();
  assert.equal(row.mine, true);
  assert.equal(row.status, "working");
  assert.equal(row.revision, 3);
  assert.match(row.latest.text, /Reassigned from Agent A .* to pi .*Save the review/);
  assert.equal(row.history[1].text, "Claimed");
  await assert.rejects(call({ action: "release", id, revision: 3, note: "Late" }), /Only the assigned/);
  await finish(3);
  assert.equal((await read()).status, "done");
  await assert.rejects(send({ revision: 4, replaceAgentId: "two" }), /Assignment changed/);
});

const launch = { provider: "pi", model: "local/test", thinkingOptionId: "high" };
function launchApi(create, disabledTools = []) {
  const model = { id: "local/test", label: "Test", thinkingOptions: [{ id: "high", label: "High" }] };
  return {
    providers: { waitForReady: async () => ({ entries: [
      { provider: "pi", label: "Pi", enabled: true, status: "ready", models: [model], modes: [] },
      { provider: "codex", label: "Codex", status: "ready", enabled: true, models: [model],
        modes: [{ id: "full-access", label: "Full Access" }] },
    ] }) },
    config: { get: async () => ({ config: { tools: { enabled: true }, providers: { pi: { paseoTools: { disabledTools } } } } }) },
    agents: { create },
  };
}

test("assignments require supported settings and access to both tools", async t => {
  const { store, open, other } = await setup(t);
  await store.transaction(b => apply(b, { action: "create", projectId: "pi-rust", title: "Check settings" }));
  const { id, revision } = store.read().items[0];
  const assign = { action: "assign", id, revision, agentId: "new" };
  assert.equal(change.safeParse(assign).success, false);
  assert.equal(change.safeParse({ ...assign, agentId: "one", launch }).success, false);
  assert.equal(change.safeParse({ ...assign, launch: { ...launch, env: {} } }).success, false);
  const send = (launch, api = launchApi(assert.fail)) =>
    store.transaction(b => apply(b, change.parse({ ...assign, launch }), api, store));
  for (const bad of [{ provider: "missing" }, { model: "missing" }, { thinkingOptionId: "other" }, { modeId: "full-access" }]) {
    await assert.rejects(send({ ...launch, ...bad }), /settings changed/);
  }
  await assert.rejects(send(launch, launchApi(assert.fail, ["dispatch_update"])), /settings changed/);
  await assert.rejects(open(other, "agent", { provider: "other", reason: "create", labels: { "dispatch.project": "pi-rust" },
    capabilities: { tools: false, disabledTools: [] } }), /cannot receive/);
  await send({ ...launch, provider: "codex", modeId: "full-access" }, launchApi(async ({ config }) => {
    assert.deepEqual(config, { provider: "codex/local/test", modeId: "full-access", thinkingOptionId: "high" });
    return { id: "codex-agent" };
  }));
  assert.equal(store.read().items[0].owner, "Codex");
});

test("new Patch reviews never open a workspace in the scanner checkout", async t => {
  const { home, store, open } = await setup(t);
  await store.transaction(b => apply(b, { action: "create", projectId: "patch", title: "Review CI" }));
  const item = store.read().items[0];
  const create = async ({ cwd }) => {
    assert.equal(cwd, join(home, ".paseo/plugin-data/paseo-dispatch/reviews"));
    assert.equal(scopeFor(store.projects, cwd).id, "patch");
    const session = await open(cwd, "reviewer");
    assert.equal(session.tools.length, 2);
    return { id: "reviewer" };
  };
  await store.transaction(b => apply(b, { action: "assign", id: item.id, revision: item.revision,
    agentId: "new", launch }, launchApi(create), store));
  assert.equal(store.read().items[0].agentId, "reviewer");
});

test("new handoff uses the safe project checkout and preserves tasks on a failed launch", async t => {
  const { store, other } = await setup(t);
  await store.transaction(b => apply(b, { action: "create", projectId: "pi-rust", title: "Check results" }));
  const { id, revision } = store.read().items[0];
  const send = create => store.transaction(b => apply(b, { action: "assign", id, revision, agentId: "new", launch }, launchApi(create), store));
  await assert.rejects(send(async () => { throw Error("Offline"); }), /Offline/);
  assert.equal(store.read().items[0].status, "todo");
  await send(async options => {
    assert.equal(options.cwd, other);
    assert.deepEqual(options.config, { provider: "pi/local/test", thinkingOptionId: "high" });
    assert.equal(options.labels["dispatch.project"], "pi-rust");
    assert.ok(options.idempotencyKey);
    return { id: "new-agent" };
  });
  assert.equal(store.read().items[0].agentId, "new-agent");

  const replace = create => store.transaction(b => apply(b, { action: "assign", id, revision: 2,
    agentId: "new", replaceAgentId: "new-agent", launch }, launchApi(create), store));
  await assert.rejects(replace(async () => { throw Error("Offline"); }), /Offline/);
  assert.equal(store.read().items[0].agentId, "new-agent");
  await replace(async options => {
    assert.equal(options.idempotencyKey, `dispatch:${id}:2`);
    assert.match(options.prompt, /reassignment/);
    return { id: "replacement" };
  });
  assert.equal(store.read().items[0].agentId, "replacement");
});
