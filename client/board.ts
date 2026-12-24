import type { Launch } from "../shared/launch";
import type { Board, Change, Item } from "../shared/dispatch";
import { activity, location, subject } from "./brief";

export const queues = {
  inbox: "Inbox", todo: "Tasks", working: "Working", watching: "Watching",
  done: "Handled", activity: "Activity",
} as const;
export type Queue = keyof typeof queues;
export type Move = Extract<Change, { action: "move" }>["status"];
export type Event = Item["history"][number];
export type Entry = { item: Item; event?: Event };

function priority(item: Item): number {
  const group = item.status !== "decision" ? 2 : item.reason === "risk" ? 0 : 1;
  const rank = { high: 0, normal: 1, low: 2 };
  return group * 3 + rank[item.priority ?? "normal"];
}

export function ledger(board: Board, projectId: string | null, queue: Queue, search: string) {
  const names = new Map(board.projects.map(project => [project.id, project.name]));
  const terms = search.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const counts = { inbox: 0, decision: 0, todo: 0, working: 0, watching: 0, done: 0, activity: 0 };
  const decisions = new Map<string, number>();
  const live: Entry[] = [];
  const done: Entry[] = [];
  for (const item of board.items) {
    if (item.status === "decision") {
      decisions.set(item.projectId, (decisions.get(item.projectId) ?? 0) + 1);
    }
    if (projectId && item.projectId !== projectId) continue;
    counts[item.status]++;
    counts.activity += item.history.length;
    if (terms.length) {
      const text = [names.get(item.projectId), item.title, subject(item.title), location(item, ""), item.ref,
        item.summary, item.question, item.owner, item.category, item.priority, item.kind,
        item.url, item.status, item.review?.author, item.review?.head, item.review?.change,
        ...item.history.flatMap(event => [event.actor, event.text, activity(event)])].join(" ").toLowerCase();
      if (!terms.every(term => text.includes(term))) continue;
    } else if (queue === "activity") {
      for (const event of item.history) live.push({ item, event });
      continue;
    } else if (queue === "inbox") {
      if (item.status !== "decision" && item.status !== "inbox") continue;
    } else if (item.status !== queue) continue;
    (item.status === "done" ? done : live).push({ item });
  }
  live.sort((a, b) => {
    if (a.event && b.event) return Date.parse(b.event.at) - Date.parse(a.event.at);
    return priority(a.item) - priority(b.item) || (a.item.status === "decision"
      ? Date.parse(a.item.createdAt) - Date.parse(b.item.createdAt)
      : Date.parse(b.item.updatedAt) - Date.parse(a.item.updatedAt));
  });
  done.sort((a, b) => Date.parse(b.item.updatedAt) - Date.parse(a.item.updatedAt));
  counts.inbox += counts.decision;
  return { names, counts, decisions, live, done };
}

export type Ledger = ReturnType<typeof ledger>;

export function canAssign(item: Item, patchStale: boolean): boolean {
  if (item.status === "done" || (item.source === "patch" && patchStale)) return false;
  return item.status !== "working" || !!item.agentId;
}

export function move(item: Item, status: Move, text = ""): Change {
  const note = text.trim();
  return { action: "move", id: item.id, revision: item.revision, status, ...(note && { note }) };
}

export function assign(item: Item, agentId: string, text: string, launch?: Launch): Change {
  const note = text.trim();
  return { action: "assign", id: item.id, revision: item.revision, agentId,
    ...(item.status === "working" && item.agentId && { replaceAgentId: item.agentId }),
    ...(launch && { launch }), ...(note && { note }) };
}

export function github(url: string | null): url is string {
  return !!url && /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\//i.test(url) && !/[\s\\]/.test(url);
}

export function age(timestamp: string, now = Date.now()): string {
  const minutes = Math.floor((now - Date.parse(timestamp)) / 60000);
  if (!Number.isFinite(minutes)) return "—";
  if (minutes < 1) return "now";
  if (minutes < 60) return `${minutes}m`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)}h`;
  return `${Math.floor(minutes / 1440)}d`;
}
