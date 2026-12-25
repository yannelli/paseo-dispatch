import assert from "node:assert/strict";
import { test } from "node:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { load } from "./load.mjs";

const { Store, create } = load("../server/store.ts");
const { DispatchBridge } = load("../server/bridge.ts");
const { Phone } = load("../server/phone.ts");
const { permits } = load("../shared/access.ts");

function fixture(t) {
  const home = mkdtempSync(join(tmpdir(), "migration-"));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const root = join(home, "data");
  const open = () => new Store(home, root);
  const { dir, projects } = open();
  const path = join(dir, "board.json");
  const saved = {
    projects: [
      ...projects.map(({ id }) => ({ id, name: "Built-in", roots: [join(home, "old")] })),
      { id: "garden", name: "Garden", roots: [join(home, "garden")] },
    ],
    items: [create("garden", "Check watering schedule", "Check timing", "user", "Owner")],
    patch: { lastRun: null, repos: 0, error: "Patch report unavailable", stale: true, runs: [] },
    tokens: { example: "revision" },
  };
  Object.assign(saved.projects[0], { icon: { preset: "web" }, iconRevision: 3 });
  const loadBoard = () => {
    writeFileSync(path, JSON.stringify(saved), { mode: 0o600 });
    return open();
  };
  async function roundTrip(store) {
    await store.transaction(() => {});
    const data = JSON.parse(readFileSync(path));
    assert.deepEqual(data.items, saved.items);
    assert.deepEqual(data.tokens, saved.tokens);
    assert.deepEqual(data.patch, saved.patch);
    assert.deepEqual(data.projects[0].icon, saved.projects[0].icon);
    assert.equal(data.projects[0].iconRevision, 3);
    assert.deepEqual(data.projects[0].roots, projects[0].roots);
    assert.deepEqual(data.projects[2].roots, saved.projects[2].roots);
    assert.deepEqual(open().read(), store.read());
  }
  return { dir, saved, loadBoard, roundTrip, open };
}

test("main boards keep native tools without enabling phone or inbox sharing", async t => {
  const { dir, loadBoard, roundTrip } = fixture(t);
  const store = loadBoard();
  assert.equal(store.read().agentTools, true);
  assert.equal(store.read().accessRevision, 0);
  for (const { access } of store.projects) {
    assert.equal(access.mode, "full");
    assert.equal(access.publish, false);
    assert.equal(access.actions, false);
  }
  await new Phone(store).sync();
  new DispatchBridge(store).publish();
  for (const folder of ["phone", "switchboard"]) assert(!existsSync(join(dir, folder)));
  await roundTrip(store);
});

test("kit access, denials and opt-ins survive without granting a phone", async t => {
  const { dir, saved, loadBoard, roundTrip } = fixture(t);
  saved.agentTools = false;
  saved.accessRevision = 14;
  saved.projects[0].access = { mode: "disabled", allowed: ["complete"], publish: false, actions: false };
  saved.projects[1].access = { mode: "read", allowed: [], publish: true, actions: false };
  saved.projects[2].access = { mode: "restricted", allowed: ["list", "add"], publish: true, actions: true };
  const store = loadBoard();
  assert.equal(store.read().agentTools, false);
  assert.equal(store.read().accessRevision, 14);
  assert.deepEqual(store.projects.map(p => p.access), saved.projects.map(p => p.access));
  assert(!permits(true, store.projects[0].access, "complete"));
  assert(!permits(true, store.projects[2].access, "complete"));
  new DispatchBridge(store).publish();
  assert.equal(JSON.parse(readFileSync(join(dir, "switchboard/board.json"))).items[0].actions, true);
  assert.equal(new Phone(store).configure({}).access, null);
  await roundTrip(store);
});

test("partial kit metadata never promotes an unconfigured project to full", t => {
  const { saved, loadBoard } = fixture(t);
  saved.agentTools = true;
  assert.equal(loadBoard().projects[2].access.mode, "disabled");
  delete saved.agentTools;
  saved.projects[0].access = { mode: "disabled", allowed: [], publish: false, actions: false };
  assert.equal(loadBoard().projects[2].access.mode, "disabled");
  saved.projects[0].access.actions = true;
  assert.throws(loadBoard, /Enable snapshots/);
});

test("existing private phone settings survive independently of kit sharing", async t => {
  const { dir, loadBoard, roundTrip, open } = fixture(t);
  const grant = { fingerprint: "A".repeat(20), projects: ["garden"], assignments: false };
  const phoneDir = join(dir, "phone");
  mkdirSync(phoneDir, { mode: 0o700 });
  writeFileSync(join(phoneDir, "access.json"), JSON.stringify(grant), { mode: 0o600 });
  const store = loadBoard();
  const phone = new Phone(store);
  assert.deepEqual(phone.configure({}).access, grant);
  await phone.sync();
  new DispatchBridge(store).publish();
  assert(!existsSync(join(dir, "switchboard")));
  assert(!JSON.stringify(store.read()).includes(grant.fingerprint));
  await roundTrip(store);
  assert.deepEqual(new Phone(open()).configure({}).access, grant);
});
