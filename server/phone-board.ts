import type { PluginHandlerContext } from "@getpaseo/plugin/server";
import { z } from "zod";
import { note, title, type Board } from "../shared/dispatch";
import type { Access } from "../shared/phone";
import { category, priority } from "../shared/visuals";
import { canHandoff } from "../shared/access";
import { assignItem, candidates } from "./changes";
import { create, current, record, type Store } from "./store";

type Api = PluginHandlerContext["paseo"];
const id = z.string().min(1).max(250);
const target = { projectId: id, id, revision: z.number().int().positive() };
const edit = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("create"), projectId: id, title, summary: note.optional(),
    category: category.optional(), priority: priority.optional() }),
  z.strictObject({ ...target, action: z.literal("move"), status: z.enum(["todo", "watching", "done", "inbox"]), note: note.optional() }),
  z.strictObject({ ...target, action: z.literal("answer"), note }),
  z.strictObject({ ...target, action: z.literal("note"), note }),
  z.strictObject({ ...target, action: z.literal("assign"), agentId: id.refine(v => v !== "new"),
    replaceAgentId: id.optional(), note: note.optional() }),
]);

export async function phoneAgents(store: Store, grant: Access, api?: Api) {
  if (!grant.assignments || !api || !store.connected.size) return {};
  const entries = await Promise.all(grant.projects.map(async id =>
    [id, (await candidates(api, store, id)).filter(a => a.id !== "new")] as const));
  return Object.fromEntries(entries);
}

export function phoneBoard(board: Board, grant: Access, agents: Awaited<ReturnType<typeof phoneAgents>>) {
  const projects = board.projects.filter(p => grant.projects.includes(p.id))
    .map(({ id, name, icon, agentIcon, access }) => ({
      id, name, icon: icon ?? agentIcon,
      agents: grant.assignments && canHandoff(board.agentTools, access) ? agents[id] ?? [] : [],
    }));
  const items = board.items.filter(i => grant.projects.includes(i.projectId)).map(item => ({
    ...item, stale: item.source === "patch" && board.patch.stale,
    url: item.url && /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/\w+\/\d+$/.test(item.url) ? item.url : null,
  }));
  return { projects, items };
}

export async function phoneEdit(store: Store, board: Board, grant: Access, raw: unknown, api?: Api): Promise<void> {
  const change = edit.parse(raw);
  if (!grant.projects.includes(change.projectId) || !board.projects.some(p => p.id === change.projectId)) {
    throw new Error("Project not shared.");
  }
  if (change.action === "create") {
    const item = create(change.projectId, change.title, change.summary ?? "", "user", "Owner");
    board.items.unshift({ ...item, category: change.category, priority: change.priority });
    return;
  }
  const item = current(board.items, change.id, change.revision, change.projectId);
  if (change.action === "assign") {
    if (!grant.assignments || !api) throw new Error("Assignments unavailable.");
    return assignItem(board, item, change, api, store);
  }
  if (item.source === "patch" && board.patch.stale) throw new Error("Patch unavailable.");
  if (change.action === "answer" && (item.status !== "decision" || !item.question || !item.agentId)) {
    throw new Error("No pending decision.");
  }
  if (change.action !== "note") {
    item.status = change.action === "answer" ? "todo" : change.status;
    item.agentId = item.owner = item.reason = null;
    delete item.question;
  }
  record(item, "Owner", change.note ?? `Moved to ${item.status}`);
}
