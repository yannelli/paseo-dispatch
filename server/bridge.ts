import { randomUUID } from "node:crypto";
import {
  closeSync, constants, existsSync, fstatSync, lstatSync, mkdirSync, openSync,
  readdirSync, readFileSync, renameSync, rmSync, writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { note, type Board, type Item } from "../shared/dispatch";
import { moveItem } from "./changes";
import { current, type Store } from "./store";

const id = z.string().min(1).max(250);
const target = { project: id, itemId: id, revision: z.number().int().positive() };
const action = z.discriminatedUnion("action", [
  z.strictObject({ ...target, action: z.literal("done"), note: note.optional() }),
  z.strictObject({ ...target, action: z.literal("answer"), note }),
]);

function snapshot(item: Item) {
  const { projectId, id, revision, status, owner, title, summary, question, ref, url, history } = item;
  return {
    project: projectId, itemId: id, revision, status, title: title.slice(0, 256),
    text: (question ?? summary).slice(0, 500), owner: owner?.slice(0, 60), ref: ref?.slice(0, 250),
    url: url && url.length <= 512 && /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/\w+\/\d+$/.test(url) ? url : undefined,
    history: history.slice(0, 5).map(entry => `${entry.actor.slice(0, 60)}: ${entry.text.slice(0, 240)}`),
  };
}

class Denied extends Error {}

function applyAction(board: Board, request: z.infer<typeof action>): void {
  const access = board.projects.find(p => p.id === request.project)?.access;
  if (!access?.publish || !access.actions) throw new Denied("Owner actions disabled.");
  const row = current(board.items, request.itemId, request.revision, request.project);
  if (row.status === "done" || (row.source === "patch" && board.patch.stale)) {
    throw new Denied("Item unavailable. Refresh and retry.");
  }
  if (request.action === "answer" && (row.status !== "decision" || !row.question || !row.agentId || !row.owner)) {
    throw new Denied("No pending decision.");
  }
  moveItem(row, request.action === "answer" ? "todo" : "done", request.note);
}

function privateDirectory(path: string): void {
  mkdirSync(path, { recursive: true, mode: 0o700 });
  const stat = lstatSync(path);
  if (!stat.isDirectory() || (process.getuid && (stat.uid !== process.getuid() || (stat.mode & 0o077)))) {
    throw new Error("Dispatch bridge directory must be private.");
  }
}

function write(path: string, data: unknown): void {
  const temp = `${path}.${randomUUID()}.tmp`;
  try {
    writeFileSync(temp, JSON.stringify(data), { mode: 0o600, flag: "wx", flush: true });
    renameSync(temp, path);
  } finally {
    rmSync(temp, { force: true });
  }
}

function readRequest(path: string) {
  const fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  try {
    const stat = fstatSync(fd);
    if (!stat.isFile() || stat.size > 8192 || Date.now() - stat.mtimeMs > 40_000) {
      throw new Denied("Invalid or expired request.");
    }
    return action.parse(JSON.parse(readFileSync(fd, "utf8")));
  } finally {
    closeSync(fd);
  }
}

export class DispatchBridge {
  private readonly dir: string;
  private readonly store: Store;

  constructor(store: Store) {
    this.store = store;
    this.dir = join(store.dir, "switchboard");
  }

  publish(): void {
    const { projects, items, patch } = this.store.read();
    const shared = new Map(projects.filter(p => p.access?.publish).map(p => [p.id, p.access?.actions === true]));
    if (!shared.size && !existsSync(this.dir)) return;
    privateDirectory(this.dir);
    const path = join(this.dir, "board.json");
    if (!shared.size) {
      rmSync(path, { force: true });
      return;
    }
    privateDirectory(join(this.dir, "requests"));
    privateDirectory(join(this.dir, "replies"));
    const snapshots = items.filter(i => shared.has(i.projectId)).map(item => ({
      ...snapshot(item),
      actions: shared.get(item.projectId) && !(item.source === "patch" && patch.stale),
    }));
    write(path, { updatedAt: Date.now(), items: snapshots });
  }

  async poll(): Promise<void> {
    if (!existsSync(this.dir)) return;
    privateDirectory(this.dir);
    const requests = join(this.dir, "requests");
    const replies = join(this.dir, "replies");
    privateDirectory(requests);
    privateDirectory(replies);
    for (const entry of readdirSync(requests, { withFileTypes: true })) {
      if (!entry.isFile() || !entry.name.endsWith(".json") || !z.uuid().safeParse(entry.name.slice(0, -5)).success) continue;
      const request = join(requests, entry.name);
      const reply = join(replies, entry.name);
      if (!existsSync(reply)) {
        let result: { ok: boolean; error?: string };
        try {
          const input = readRequest(request);
          await this.store.transaction(board => applyAction(board, input));
          result = { ok: true };
        } catch (error) {
          if (error instanceof Denied) result = { ok: false, error: error.message };
          else if (error instanceof SyntaxError || error instanceof z.ZodError) result = { ok: false, error: "Invalid request." };
          else {
            console.error("Dispatch: owner action failed", error);
            result = { ok: false, error: "Item unavailable or changed. Refresh and retry." };
          }
        }
        write(reply, result);
        if (result.ok) this.publish();
      }
      rmSync(request, { force: true });
    }
  }

  start(): () => void {
    let busy = false;
    let next = 0;
    const tick = async () => {
      if (busy) return;
      busy = true;
      try {
        if (Date.now() >= next) {
          if (this.store.projects.some(p => p.access?.publish)) await this.store.transaction();
          this.publish();
          next = Date.now() + 10_000;
        }
        await this.poll();
      } catch (error) {
        console.error("Dispatch: local sync failed", error);
      } finally {
        busy = false;
      }
    };
    void tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }
}
