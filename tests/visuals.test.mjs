import test from "node:test";
import assert from "node:assert/strict";
import { load } from "./load.mjs";
const { mark, svgIcon, category, priority } = load("../shared/visuals.ts");
const { change } = load("../shared/dispatch.ts");

const custom = { path: "M3 12 L12 3 L21 12 L12 21 Z", color: "#5d63DD" };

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
