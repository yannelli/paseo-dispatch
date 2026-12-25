// Run from the repo root: node tests/access-ui.mjs [screenshot-directory].
// Set CHROMIUM to the browser executable. Supply these test-only tools via NODE_PATH:
// playwright 1.62.1, esbuild 0.25.12, react-dom 19.1.0 and react-native-web 0.21.4.
import assert from "node:assert/strict";
import { test } from "node:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { load } from "./load.mjs";

const { chromium } = load("playwright");
const { build } = load("esbuild");
const host = resolve("tests/access-host.jsx");
const bundle = await build({
  entryPoints: [host], bundle: true, write: false, jsx: "automatic",
  alias: {
    "@getpaseo/plugin/client": host, "@getpaseo/plugin/client/ui": host,
    react: dirname(load.resolve("react/package.json")),
    "react-native": dirname(load.resolve("react-native-web/package.json")),
    "react-dom": dirname(load.resolve("react-dom/package.json")),
  },
});

function fixture(t) {
  const home = mkdtempSync(join(tmpdir(), "access-ui-"));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  process.env.HOME = home;
  process.env.PASEO_HOME = join(home, "paseo");
  process.env.SWITCHBOARD_DATA = join(home, "hub");
  const { Store } = load("../server/store.ts");
  const store = new Store();
  const report = store.projects[0].roots[0];
  mkdirSync(join(report, "runs"), { recursive: true });
  writeFileSync(join(report, "state.json"), JSON.stringify({ last_run: new Date().toISOString(), repos: [],
    reviewed: {}, resolved: [], discussions: {}, issues: {}, thread_notes: {}, act_now: [] }));
  const handlers = new Map();
  const stop = load("../index.server.ts").default({
    addHook() {},
    handle(rpc, run) {
      handlers.set(rpc.name, async input => rpc.output.parse(await run(rpc.input.parse(input), { paseo: {} })));
    },
  });
  t.after(stop);
  return { home, dir: store.dir, rpc: (name, input = {}) => handlers.get(name)(input) };
}

for (const width of [320, 390, 1280]) test(`separate access settings at ${width}px`, async t => {
  const { home, dir, rpc } = fixture(t);
  const root = join(home, "projects", "garden");
  mkdirSync(root, { recursive: true });
  const board = await rpc("dispatch.change", { action: "project", name: "Garden", root });
  const project = board.projects.find(p => p.name === "Garden");
  assert.equal(project.access.mode, "disabled");
  const access = async () => (await rpc("dispatch.board")).projects.find(p => p.id === project.id).access;
  const phone = async () => (await rpc("dispatch.phone")).access;
  const snapshot = join(dir, "switchboard/board.json");
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM,
    args: ["--disable-background-networking"] });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width, height: 844 }, hasTouch: width < 640 });
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on("pageerror", error => { errors.push(error); console.error(error); });
  await page.route("**/*", route => route.abort());
  await page.exposeFunction("rpc", async (name, input) => {
    const result = await rpc(name, input);
    if (result.projects) result.projects = result.projects.filter(p => p.id === project.id);
    return result;
  });
  await page.setContent('<main style="display:flex;height:100vh;font-family:sans-serif"></main>');
  await page.addScriptTag({ content: bundle.outputFiles[0].text });
  const dialog = page.getByRole("dialog");
  const button = name => dialog.getByRole("button", { name, exact: true }).first();
  const click = name => button(name).click();
  const settings = () => page.getByRole("button", { name: /Project settings|More projects/ }).click();
  async function shot(name) {
    assert(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth));
    if (process.argv[2]) await dialog.screenshot({ path: join(process.argv[2], `${name}-${width}.png`) });
  }
  await settings();
  await click("Project access");
  assert.equal(await button("Accept owner actions").count(), 0);
  assert.equal(await button("Phone access").count(), 0);
  await click("Restricted");
  await click("Complete");
  await click("Publish snapshots");
  await click("Accept owner actions");
  await dialog.getByText(/Owners can mark/).waitFor();
  assert.deepEqual(await access(), { mode: "restricted", allowed: ["list", "complete"], publish: true, actions: true });
  assert.equal(await phone(), null);
  await shot("project");
  await click("Done");
  await settings();
  await click("Phone access");
  await dialog.getByLabel("Phone fingerprint").fill("a".repeat(20));
  assert(await button("Authorize phone").isDisabled());
  await click("Garden");
  assert.equal(await button("Publish snapshots").count(), 0);
  await shot("phone");
  await click("Authorize phone");
  await button("Authorize phone").waitFor({ state: "hidden" });
  const granted = await phone();
  assert.deepEqual(granted, { fingerprint: "A".repeat(20), projects: [project.id], assignments: false });
  assert((await access()).actions);
  assert(!readFileSync(snapshot, "utf8").includes(granted.fingerprint));
  await click("Project access");
  await click("Enable Dispatch agent tools");
  await dialog.getByText(/off for all projects/).waitFor();
  assert((await access()).publish);
  await click("Publish snapshots");
  await button("Accept owner actions").waitFor({ state: "hidden" });
  assert(!existsSync(snapshot));
  assert(!(await access()).actions);
  assert.deepEqual(await phone(), granted);
  await click("Done");
  await settings();
  await click("Phone access");
  await click("Revoke phone");
  await button("Revoke phone").waitFor({ state: "hidden" });
  assert.equal(await phone(), null);
  assert.deepEqual(errors, []);
});
