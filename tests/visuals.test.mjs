import test from "node:test";
import assert from "node:assert/strict";
import { load } from "./load.mjs";
const { mark, svgIcon, category, priority } = load("../shared/visuals.ts");
const { change } = load("../shared/dispatch.ts");

const { matchingProjects, stateSymbol, rowSymbol, symbols, priorities, statuses, kinds, backing, tint } = load("../client/symbols.ts");

const custom = { path: "M3 12 L12 3 L21 12 L12 21 Z", color: "#5d63DD" };

test("Paseo icons match exact local project roots and prefer a real icon", () => {
  const project = { roots: ["/a", "/b"] };
  const local = { hostId: "host", rootPath: "/a", iconRevision: null };
  const icon = { ...local, rootPath: "/b", iconRevision: "3" };
  const projects = [local, { ...local, hostId: "other" }, { ...local, rootPath: "/a/work" }, icon];
  const query = matchingProjects(project, "host");
  assert.deepEqual(projects.filter(query.where).sort(query.orderBy), [icon, local]);
  assert.deepEqual(projects.filter(matchingProjects({ ...project, agentIcon: custom }, "host").where), [icon]);
});

test("PR attention replaces a placeholder but not a real project icon", () => {
  const { attentionIcon } = load("../client/artwork.ts");
  assert.equal(load("@getpaseo/plugin").findSvgIconProblem(attentionIcon.svg), null);
  const placeholder = { hostId: "local", rootPath: "/patch", iconRevision: null };
  const match = matchingProjects({ id: "patch", roots: ["/patch"] }, "local");
  assert.equal(match.where(placeholder), false);
  assert.equal(match.where({ ...placeholder, iconRevision: "1" }), true);
});

test("status and priority icons stay distinct from custom artwork", () => {
  assert.deepEqual(Object.keys(priorities), priority.options);
  for (const key of category.options) assert.ok(symbols[key].name);
  for (const set of [priorities, statuses, kinds]) {
    const values = Object.values(set);
    assert.equal(new Set(values.map(s => s.name)).size, values.length);
  }
  const row = { kind: "pr", status: "decision", reason: "risk", icon: custom };
  assert.equal(rowSymbol(row, null).tone, "statusDanger");
  assert.equal(rowSymbol(row, null).name, "AlertTriangle");
  assert.equal(stateSymbol({ ...row, reason: "ambiguous" }).name, "CircleHelp");
  assert.equal(rowSymbol(row, "Merged").name, "GitMerge");
  assert.equal(rowSymbol(row, "Patch suggests merging").name, "GitPullRequest");
  assert.equal(stateSymbol({ ...row, status: "done" }).name, "CheckCheck");
  assert.notEqual(tint("blue", { surface0: "#FFFFFF" }), tint("blue", { surface0: "#181818" }));
  assert.equal(backing("#FFFFFF", "#FFFFFF"), "#151617");
  assert.equal(backing("#000000", "#151617"), "#FFFFFF");
  assert.equal(backing("#FFFFFF", "#151617"), undefined);
});

test("validates preset icons and creates standalone SVG paths", () => {
  assert.deepEqual(mark.parse({ preset: "bug" }), { preset: "bug" });
  assert.deepEqual(mark.parse(custom), custom);
  assert.match(svgIcon(custom.path).svg, /<path d="M3 12 L12 3 L21 12 L12 21 Z"/);
  assert.doesNotThrow(() => svgIcon("M1,2H10V20Q12 8 20 4C10 1.5 7 22 1 2Z"));
  assert.equal(category.safeParse("merged").success, false);
  assert.equal(priority.safeParse("risk").success, false);
});

test("icon inputs reject arbitrary markup, links, invalid colors and expensive paths", () => {
  for (const path of ["", "M1 2", "Z", "M1 2L2", "M2 2L25 5", "M1 2C3 4", "M1 2L3 4\"><image href=\"https://test/",
    "M2 3L4 5 Z1", "M0 0" + "L1 1".repeat(70), "M0 0L" + "1 ".repeat(550)]) {
    assert.throws(() => svgIcon(path));
    assert.equal(mark.safeParse({ ...custom, path }).success, false);
  }
  for (const bad of [{ preset: "fake" }, { preset: "web", ...custom }, { svg: "<svg/>" }, { ...custom, color: "url(x)" }]) {
    assert.equal(change.safeParse({ action: "projectIcon", revision: 0, projectId: "pi-rust", icon: bad }).success, false);
  }
});
