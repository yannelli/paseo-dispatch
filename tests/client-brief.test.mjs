import test from "node:test";
import assert from "node:assert/strict";
import { load } from "./load.mjs";
const { activity, location, period, recommendation, subject } = load("../client/brief.ts");

test("queue labels name the work instead of commit metadata", () => {
  assert.equal(subject("fix(snapshot): load the project list separately from the activity polls"),
    "Load project list separately");
  assert.equal(subject("feat(codemode)!: look up APIs with api() and list tools in a codemode prompt section"),
    "Look up APIs with api()");
  assert.equal(subject("fix(background-tasks): confirm saved notifications without fetching the transcript"),
    "Confirm saved notifications");
  assert.equal(subject("Fix startup delay"), "Fix startup delay");
  assert.equal(subject("CI: tests failed"), "CI: tests failed");
  assert.equal(subject("fetchData() returns {rows, count} instead of the row array"), "fetchData() return format");
  assert.equal(subject("fix: " + "x".repeat(92)).length, 42);
});

test("source labels keep the item type and external owner", () => {
  assert.equal(location({ ref: "yannelli/example#8", kind: "pr" }, "PR attention"), "example · PR #8");
  assert.equal(location({ ref: "other/example#7", kind: "issue" }, "PR attention"), "other/example · Issue #7");
  assert.equal(location({ ref: null }, "Studio"), "Studio");
});

test("activity groups events by local calendar days", () => {
  const today = new Date(2026, 11, 24, 12);
  const group = day => period(new Date(2026, 11, day).toISOString(), today);
  assert.equal(group(24), "Today");
  assert.equal(group(18), "Past 7 days");
  assert.equal(group(17), "Earlier");
});

test("advice is never presented as an outcome", () => {
  const patch = text => activity({ actor: "Patch", text });
  assert.equal(patch("Merge. The change is small."), "Patch suggests merging");
  assert.equal(patch("merged"), "Merged");
  assert.equal(patch("closed"), "Closed");
  assert.equal(patch("Close. Duplicate."), "Patch suggests closing");
  assert.equal(recommendation("Merge after CI."), null);
  assert.equal(recommendation("Do not merge."), null);
  assert.equal(activity({ actor: "Jim", text: "Moved to done" }), "Jim · Handled");
});
