import test from "node:test";
import assert from "node:assert/strict";
import { load } from "./load.mjs";
const { age, assign, canAssign, github, ledger, move } = load("../client/board.ts");

const { grouping } = load("../client/groups.ts");

const item = (id, status, day, fields = {}) => ({
  id, status, projectId: "patch", title: id, revision: 4, history: [],
  createdAt: `2026-12-0${day}T00:00:00Z`, updatedAt: `2026-12-0${day}T01:00:00Z`, ...fields,
});
const board = {
  projects: [{ id: "patch", name: "Patch" }, { id: "pi-rust", name: "Pi Rust" }],
  items: [
    item("review", "inbox", 5, { ref: "org/ui#82" }),
    item("clarify", "decision", 1, { reason: "ambiguous" }),
    item("later", "decision", 4, { reason: "risk" }),
    item("first", "decision", 2, { reason: "risk" }),
    item("closed", "done", 1, { history: [{ at: "2026-12-08T00:00:00Z", actor: "A", text: "Fixed" }] }),
    item("merged", "done", 7),
    item("code", "working", 3, { owner: "Ada", projectId: "pi-rust" }),
    item("wait", "watching", 1),
    item("test", "todo", 5, { history: [{ at: "2026-12-06T00:00:00Z", actor: "B", text: "Added" }] }),
  ],
};
const ids = rows => rows.map(row => row.item.id);

test("inbox shows only decisions and reviews with urgent questions first", () => {
  const view = ledger(board, null, "inbox", "");
  assert.deepEqual(ids(view.live), ["first", "later", "clarify", "review"]);
  assert.deepEqual(view.done, []);
  assert.deepEqual(ids(ledger(board, null, "done", "").done), ["merged", "closed"]);
  assert.deepEqual(view.counts, { inbox: 4, decision: 3, working: 1, watching: 1, todo: 1, done: 2, activity: 2 });
  assert.equal(view.decisions.get("patch"), 3);
});

test("inbox headings count reviews separately from decisions within a project", () => {
  const view = ledger(board, "patch", "inbox", "");
  assert.deepEqual(grouping(view.live, "inbox", false, view.counts), [
    { heading: "Decisions", count: 3, last: false },
    { heading: null, last: false },
    { heading: null, last: true },
    { heading: "Reviews", count: 1, last: true },
  ]);
  const empty = ledger(board, "pi-rust", "inbox", "");
  assert.deepEqual(grouping(empty.live, "inbox", false, empty.counts), []);
});

test("search groups handled items apart from open matches", () => {
  const view = ledger(board, null, "activity", "patch");
  const rows = grouping([...view.live, ...view.done], "activity", true, view.counts);
  assert.deepEqual(rows.filter(row => row.heading).map(row => row.heading), ["Results", "Handled"]);
  assert.equal(rows[view.live.length - 1].last, true);
  assert.equal(rows.at(-1).last, true);
});

test("activity sections use event dates rather than item dates", () => {
  const view = ledger(board, null, "activity", "");
  const now = new Date(2026, 11, 8, 15);
  view.live[0].event = { ...view.live[0].event, at: now.toISOString() };
  assert.deepEqual(grouping(view.live, "activity", false, view.counts, now), [
    { heading: "Today", last: true },
    { heading: "Past 7 days", last: true },
  ]);
});

test("an empty inbox never auto-selects completed work", () => {
  const view = ledger({ ...board, items: [board.items[4]] }, null, "inbox", "");
  assert.equal(view.counts.done, 1);
  assert.deepEqual([...view.live, ...view.done], []);
});

test("both the short subject and the original title are searchable", () => {
  const source = { ...board, items: [item("source", "done", 1, {
    title: "createSession() returns {id, data} instead of the expected id",
  })] };
  for (const query of ["return format", "expected id"]) {
    assert.deepEqual(ids(ledger(source, null, "inbox", query).done), ["source"]);
  }
});

test("project filter scopes counts and activity uses event time", () => {
  const view = ledger(board, "pi-rust", "inbox", "");
  assert.equal(view.counts.inbox, 0);
  assert.equal(view.counts.working, 1);
  assert.deepEqual(view.done, []);
  assert.deepEqual(ids(ledger(board, "patch", "activity", "").live), ["closed", "test"]);
  assert.deepEqual(ids(ledger(board, "pi-rust", "working", "").live), ["code"]);
});

test("search spans queues including handled work while respecting the project", () => {
  assert.deepEqual(ids(ledger(board, null, "todo", "  #82 ORG  ").live), ["review"]);
  assert.deepEqual(ids(ledger(board, null, "activity", "Pi ada").live), ["code"]);
  assert.deepEqual(ids(ledger(board, "patch", "inbox", "Ada").live), []);
  assert.deepEqual(ids(ledger(board, null, "inbox", "fixed").done), ["closed"]);
});

test("priorities sort within a queue without outranking risk or changing activity dates", () => {
  const source = { ...board, items: [
    item("review", "inbox", 4, { priority: "high" }),
    item("question", "decision", 5, { reason: "ambiguous", priority: "high" }),
    item("risk", "decision", 1, { reason: "risk", priority: "low" }),
    item("later", "todo", 7, { priority: "low", history: [{ at: "2026-12-09", actor: "A", text: "Added" }] }),
    item("usual", "todo", 4),
    item("next", "todo", 2, { priority: "high", category: "docs", kind: "message",
      history: [{ at: "2026-12-01", actor: "A", text: "Added" }] }),
  ] };
  const view = (queue, search = "") => ids(ledger(source, null, queue, search).live);
  assert.deepEqual(view("inbox"), ["risk", "question", "review"]);
  assert.deepEqual(view("todo"), ["next", "usual", "later"]);
  assert.deepEqual(view("activity"), ["later", "next"]);
  assert.deepEqual(view("inbox", "docs high message"), ["next"]);
});

test("assignment and local moves preserve the reviewed revision and optional answer", () => {
  const target = board.items[1];
  assert.deepEqual(assign(target, "new", "  Keep both "), {
    action: "assign", agentId: "new", id: "clarify", revision: 4, note: "Keep both",
  });
  assert.deepEqual(move(target, "done", "   "), { action: "move", id: "clarify", revision: 4, status: "done" });
  assert.equal(move(target, "done", " Approved ").note, "Approved");
});

test("reassignment binds the confirmed owner and revision only for working items", () => {
  const row = { ...board.items[6], agentId: "previous", source: "patch" };
  assert.equal(canAssign(row, false), true);
  assert.equal(canAssign(row, true), false);
  assert.deepEqual(assign(row, "replacement", "  Save the review  "), {
    action: "assign", id: row.id, revision: row.revision, agentId: "replacement",
    replaceAgentId: "previous", note: "Save the review",
  });
  const launch = { provider: "pi", model: "local/test" };
  assert.deepEqual(assign(row, "new", "", launch), {
    action: "assign", id: row.id, revision: row.revision, agentId: "new", replaceAgentId: "previous", launch,
  });
  assert.equal(assign({ ...row, status: "decision" }, "previous", "Continue").replaceAgentId, undefined);
});

test("assignment respects missing owners and stale Patch locks", () => {
  assert.equal(canAssign(board.items[6], false), false);
  assert.equal(canAssign(board.items[4], false), false);
  assert.equal(canAssign({ ...board.items[0], source: "patch" }, true), false);
  assert.equal(canAssign(board.items[1], true), true);
});

test("only HTTPS GitHub repository links are actionable", () => {
  assert.ok(github("https://github.com/org/repo/pull/2"));
  for (const url of [null, "http://github.com/o/r/issues/2", "https://github.com@evil.com/o/r/2",
    "https://github.com.example.org/o/r/2", "javascript:alert(1)"]) assert.equal(github(url), false);
});

test("ages use ISO instants across time zones", () => {
  const now = Date.parse("2026-12-01T12:00:00Z");
  assert.equal(age("2026-12-01T06:12:00-05:00", now), "48m");
  assert.equal(age("2026-11-29T12:00:00Z", now), "2d");
  assert.equal(age("", now), "—");
});
