import test from "node:test";
import assert from "node:assert/strict";
import { load } from "./load.mjs";
const { preferences, selection } = load("../client/launch.ts");
const { assign } = load("../client/board.ts");

const model = { id: "org/a", efforts: [{ id: "high" }, { id: "low" }], defaultEffort: "low", isDefault: true };
const list = [
  { id: "codex", defaultMode: "auto", modes: [{ id: "auto" }, { id: "full-access" }], models: [model] },
  { id: "pi", modes: [], models: [model, { ...model, id: "org/b", isDefault: false }] },
];
const prefs = preferences.parse({ provider: "pi", providerPreferences: {
  pi: { model: "org/b", thinkingByModel: { "org/b": "high" } }, codex: { mode: "full-access" },
} });

test("New agent inherits the device harness and model effort without inventing Pi modes", () => {
  const { launch } = selection(list, prefs, {});
  assert.deepEqual(launch, { provider: "pi", model: "org/b", thinkingOptionId: "high" });
  assert.deepEqual(assign({ id: "t", revision: 1 }, "new", " ok ", launch),
    { action: "assign", id: "t", revision: 1, note: "ok", agentId: "new", launch });
  assert.equal(selection(list, {}, {}).launch.provider, "pi");
  assert.equal(selection(list, prefs, { model: "org/a" }).launch.thinkingOptionId, "low");
});

test("per-launch overrides respect each harness's permissions and don't change preferences", () => {
  assert.deepEqual(selection(list, prefs, { provider: "codex" }).launch,
    { provider: "codex", model: "org/a", modeId: "full-access", thinkingOptionId: "low" });
  assert.equal(selection(list, prefs, { provider: "codex", modeId: "auto" }).launch.modeId, "auto");
  assert.equal(prefs.providerPreferences.codex.mode, "full-access");
  for (const key of ["provider", "modeId", "model", "thinkingOptionId"]) {
    assert.equal(selection(list, prefs, { [key]: "missing" }).launch, undefined);
  }
});
