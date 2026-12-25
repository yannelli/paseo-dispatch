import { mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { homedir } from "node:os";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { board, type Board, type Item, type Project } from "../shared/dispatch";
import { initialAccess } from "../shared/access";
import { initialProjects } from "./projects";
import { mergePatch, overdue, readPatch } from "./patch";
import { recentRuns } from "./runs";

const database = board.extend({ tokens: z.record(z.string(), z.string()) });
type Data = z.infer<typeof database>;

export function current(items: Item[], id: string, revision: number, scope?: string): Item {
  const row = items.find(i => i.id === id && (!scope || scope === i.projectId));
  if (!row) throw new Error("Item not found.");
  if (row.revision !== revision) throw new Error("Item changed. Refresh and retry.");
  return row;
}

export function record(item: Item, actor: string, text: string): void {
  item.revision++;
  item.updatedAt = new Date().toISOString();
  item.history = [{ at: item.updatedAt, actor, text }, ...item.history].slice(0, 30);
}

export function create(projectId: string, title: string, summary: string, source: "user" | "agent", actor: string): Item {
  const at = new Date().toISOString();
  return {
    id: randomUUID(), revision: 1, projectId, title, summary, source,
    kind: source === "user" ? "todo" : "message", status: "todo", reason: null, ref: null,
    url: null, owner: null, agentId: null, createdAt: at, updatedAt: at,
    history: [{ at, actor, text: summary || "Created" }],
  };
}

function save(path: string, data: Data): void {
  database.parse(data);
  const temp = path + ".tmp";
  writeFileSync(temp, JSON.stringify(data), { mode: 0o600, flush: true });
  renameSync(temp, path);
}

export class Store {
  readonly dir: string;
  readonly connected = new Set<string>();
  private readonly path: string;
  private readonly folder: string;
  private stamp: number | null = null;
  private data: Data;
  private queue: Promise<void> = Promise.resolve();

  constructor(home = homedir(), root = process.env.PASEO_HOME || join(home, ".paseo")) {
    const dir = this.dir = join(root, "plugin-data", "paseo-dispatch");
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    this.path = join(dir, "board.json");
    const reviewFolder = join(dir, "reviews");
    mkdirSync(reviewFolder, { recursive: true, mode: 0o700 });
    const projects = initialProjects(home, reviewFolder);
    this.folder = projects[0].roots[0];
    try {
      const savedBoard = JSON.parse(readFileSync(this.path, "utf8"));
      this.data = database.parse(savedBoard);
      // Built-in roots follow this daemon, not paths from a copied board.
      const saved = this.data.projects;
      // Only boards predating access controls implicitly granted both native tools.
      const native = savedBoard.accessRevision === undefined && savedBoard.agentTools === undefined &&
        saved.every(project => !project.access);
      for (const project of saved) {
        project.access ??= initialAccess(native ? "full" : "disabled");
      }
      this.data.projects = [
        ...projects.map(p => {
          const prior = saved.find(old => old.id === p.id);
          return { ...prior, ...p, access: prior?.access ?? p.access };
        }),
        ...saved.filter(p => !projects.some(b => b.id === p.id)),
      ];
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
      this.data = {
        items: [], tokens: {}, projects, agentTools: true, accessRevision: 0,
        patch: { lastRun: null, repos: 0, error: null, stale: true, runs: [] },
      };
    }
  }

  get projects(): Project[] {
    return this.data.projects;
  }

  private refresh(): void {
    const statePath = join(this.folder, "state.json");
    try {
      const stamp = statSync(statePath).mtimeMs;
      if (this.stamp !== stamp) {
        const source = readPatch(this.folder);
        const runs = recentRuns(this.folder);
        const tokens = { ...this.data.tokens };
        const items = mergePatch(this.data.items, tokens, source);
        const patch = { lastRun: source.run, repos: source.count, runs, error: null, stale: overdue(source.run) };
        const next = { ...this.data, tokens, patch, items };
        save(this.path, next);
        this.data = next;
        this.stamp = stamp;
      }
      this.data.patch.stale = overdue(this.data.patch.lastRun);
    } catch (error) {
      if (!this.data.patch.error) console.error("Dispatch: Patch import failed", error);
      this.data.patch.error = "Patch report unavailable";
      this.data.patch.stale = true;
      this.stamp = null;
    }
  }

  read(): Board {
    const { projects, items, patch, agentTools, accessRevision } = this.data;
    return { projects, items, patch, agentTools, accessRevision };
  }

  // One writer per plugin process. A handoff may await a host call before committing.
  transaction(change?: (draft: Board) => void | Promise<void>): Promise<Board> {
    const task = this.queue.then(async () => {
      this.refresh();
      if (change) {
        const draft = structuredClone(this.read());
        await change(draft);
        const next = { ...this.data, ...draft };
        save(this.path, next);
        this.data = next;
      }
      return this.read();
    });
    // Rejections go to the caller. A failed edit must not poison subsequent reads.
    this.queue = task.then(() => undefined, () => undefined);
    return task;
  }
}
