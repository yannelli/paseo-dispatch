import { readFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import type { Board, Item } from "../shared/dispatch";

const key = z.string().regex(/^[\w-]+\/[\w.-]+#\d+$/).refine(s => !/\/\.{1,2}#/.test(s));
const records = z.record(key, z.string());
const stateSchema = z.object({
  last_run: z.iso.datetime(), repos: z.array(z.string()), act_now: z.array(key), reviewed: records,
  issues: records, discussions: records, thread_notes: records,
  resolved: z.array(z.object({
    key, title: z.string(), url: z.string(), state: z.string(), at: z.iso.date(),
  })),
});

type PatchState = z.infer<typeof stateSchema>;
type Source = { token: string; row: Item };
export type Snapshot = { run: string; count: number; sources: Source[] };

function line(value: string, max: number): string {
  const flat = value.replace(/\s+/g, " ").trim();
  return flat.length <= max ? flat : flat.slice(0, max - 1).trimEnd() + "…";
}

function firstSentence(text: string): string {
  const plain = text.replace(/`([^`]+)`/g, "$1");
  return line(plain.split(/(?<=[.!?])\s+/)[0], 240);
}

function review(folder: string, repo: string, number: string, head: string | undefined) {
  const path = join(folder, "reviews", repo.replace(/^yannelli\//, ""), `${number}.md`);
  let body: string;
  try {
    body = readFileSync(path, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    return null;
  }
  if (!head || !body.split(/\r?\n/).includes(`- Head: ${head}`)) return null;
  const summary = body.match(/^\*\*Summary:\*\* (.+)$/m)?.[1] ?? "";
  const riskSection = body.split(/^\*\*Risks:\*\*/m)[1]?.split(/^\*\*Suggested call:/m)[0] ?? "";
  const risks = Array.from(riskSection.matchAll(/^\d+\. (.+)$/gm), match => firstSentence(match[1]))
    .filter(risk => !/^none found\.?$/i.test(risk)).slice(0, 6);
  return {
    review: {
      author: body.match(/^- Author: ([\w-]+)/m)?.[1] ?? "",
      head, change: firstSentence(summary), risks,
    },
    title: body.match(/^# [^\n]+? #\d+: (.+)$/m)?.[1],
    call: body.match(/^\*\*Suggested call:\*\* (.+)$/m)?.[1],
  };
}

function source(folder: string, ref: string, state: PatchState, closed?: PatchState["resolved"][number]): Source {
  const [repo, number] = ref.split("#");
  const kind = state.issues[ref] || closed?.url.includes("/issues/") ? "issue"
    : state.discussions[ref] || closed?.url.includes("/discussions/") ? "discussion" : "pr";
  const segment = kind === "pr" ? "pull" : `${kind}s`;
  const reviewed = !closed && kind === "pr" ? review(folder, repo, number, state.reviewed[ref]) : null;
  const summary = closed?.state ?? reviewed?.call ?? state.thread_notes[ref] ?? "Review pending";
  const title = closed?.title ?? reviewed?.title ?? state.thread_notes[ref] ?? ref;
  const status = closed ? "done" : state.act_now.includes(ref) ? "inbox" : "watching";
  const date = closed ? `${closed.at}T00:00:00Z` : state.last_run;
  const token = [status, state.reviewed[ref] ?? state.issues[ref] ?? state.discussions[ref] ?? closed?.at].join(":");
  const row: Item = {
    id: `patch:${ref}`, revision: 1, source: "patch", kind, ref,
    projectId: ["yannelli/pi-rust", "yannelli/pi-rust-extensions"].includes(repo) ? "pi-rust" : "patch",
    url: `https://github.com/${repo}/${segment}/${number}`, title: line(title, 256), summary: line(summary, 240),
    ...(reviewed ? { review: reviewed.review } : {}),
    status, reason: null, owner: null, agentId: null, createdAt: date, updatedAt: date,
    history: [{ at: date, actor: "Patch", text: line(summary, 240) }],
  };
  return { token, row };
}

export function readPatch(folder: string): Snapshot {
  const state = stateSchema.parse(JSON.parse(readFileSync(join(folder, "state.json"), "utf8")));
  const active = new Set([
    ...state.act_now, ...Object.keys(state.reviewed), ...Object.keys(state.issues), ...Object.keys(state.discussions),
  ]);
  const sources = Array.from(active, ref => source(folder, ref, state));
  for (const closed of state.resolved) {
    if (!active.has(closed.key)) sources.push(source(folder, closed.key, state, closed));
  }
  return { run: state.last_run, count: state.repos.length, sources };
}

export function mergePatch(items: Item[], tokens: Record<string, string>, incoming: Snapshot): Item[] {
  const prior = new Map(items.map(i => [i.id, i]));
  const imported = incoming.sources.map(({ token, row }) => {
    const old = prior.get(row.id);
    if (old && tokens[row.id] === token) return { ...old, title: row.title, summary: row.summary, review: row.review };
    tokens[row.id] = token;
    if (old) {
      row.createdAt = old.createdAt;
      row.history = [...row.history, ...old.history].slice(0, 30);
      row.revision = old.revision + 1;
    }
    return row;
  });
  const present = new Set(imported.map(i => i.id));
  for (const id of Object.keys(tokens)) if (!present.has(id)) delete tokens[id];
  return [...items.filter(i => i.source !== "patch"), ...imported];
}

// A run is overdue once the most recent weekday 20:00 Eastern slot is an hour old.
export function overdue(run: Board["patch"]["lastRun"], now = new Date()): boolean {
  if (!run) return true;
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York", weekday: "short", year: "numeric", month: "numeric", day: "numeric",
    hour: "numeric", hourCycle: "h23",
  });
  function local(time: Date): number {
    const parts = Object.fromEntries(formatter.formatToParts(time).map(p => [p.type, p.value]));
    return Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour);
  }
  const wall = local(now);
  const slot = new Date(wall);
  slot.setUTCHours(20);
  if (wall < slot.getTime() + 3600000) slot.setUTCDate(slot.getUTCDate() - 1);
  while ([0, 6].includes(slot.getUTCDay())) slot.setUTCDate(slot.getUTCDate() - 1);
  return local(new Date(run)) < slot.getTime();
}
