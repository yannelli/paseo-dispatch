import test from "node:test";
import assert from "node:assert/strict";
import { load } from "./load.mjs";
const { projectTabs, tabSettings } = load("../client/tabs.ts");
const projects = ["one", "two", "three"].map(id => ({ id }));
const sizes = new Map(projects.map(p => [p.id, 80]));

test("phone and desktop layouts are independent device preferences", () => {
  assert.equal(tabSettings.scope, "device");
  assert.deepEqual(tabSettings.schema.parse({ phone: "More" }), {
    phone: "More", desktop: "Adaptive", project: null, pinned: [],
  });
});

test("adaptive tabs reduce gaps before moving unselected projects to More", () => {
  const fit = (mode, width) => projectTabs(projects, [], "three", mode, width, sizes, 32);
  assert.equal(fit("Adaptive", 270).overflow, false);
  assert.equal(fit("More", 270).overflow, true);
  assert.deepEqual(fit("Adaptive", 120).visible, [projects[2]]);
  for (const mode of ["Scroll", "Stack"]) assert.deepEqual(fit(mode, 120).visible, projects);
});

test("pinned projects precede the remaining projects without displacing the selection", () => {
  const result = projectTabs(projects, ["two"], "three", "More", 208, sizes, 16);
  assert.deepEqual(result.visible.map(p => p.id), ["two", "three"]);
});
