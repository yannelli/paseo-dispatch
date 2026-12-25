import type { PluginHandlerContext } from "@getpaseo/plugin/server";
import { randomUUID } from "node:crypto";
import { existsSync, lstatSync, mkdirSync, readFileSync, renameSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { access, type Access } from "../shared/phone";
import { phoneBoard, phoneEdit } from "./phone-board";
import type { Store } from "./store";

const request = z.strictObject({
  id: z.uuid(), version: z.uuid(), expires: z.number().int(), change: z.unknown(),
});

function write(path: string, value: unknown): void {
  const temp = path + "." + randomUUID();
  try {
    writeFileSync(temp, JSON.stringify(value), { mode: 0o600, flag: "wx", flush: true });
    renameSync(temp, path);
  } finally {
    rmSync(temp, { force: true });
  }
}

function read(path: string): unknown {
  const file = lstatSync(path);
  if (!file.isFile() || file.size > 65536 || (process.getuid && (file.uid !== process.getuid() || file.mode & 0o077))) {
    throw new Error("Invalid private file.");
  }
  return JSON.parse(readFileSync(path, "utf8"));
}

// Separate from the optional Switchboard project export. Only this plugin writes the board.
export class Phone {
  private readonly dir: string;
  private readonly settings: string;
  private readonly snapshot: string;
  private readonly edit: string;
  private grant: Access | null = null;
  private applying = false;
  private version = "";
  private last = "";
  private receipt?: { id: string; ok: boolean };
  private stopped = false;
  api?: PluginHandlerContext["paseo"];

  constructor(private readonly store: Store) {
    this.dir = join(store.dir, "phone");
    this.settings = join(this.dir, "access.json");
    this.snapshot = join(this.dir, "snapshot.json");
    this.edit = join(this.dir, "edit.json");
    if (existsSync(this.dir)) {
      this.check();
      this.clear();
      if (existsSync(this.settings)) this.grant = access.parse(read(this.settings));
    }
  }

  private check(): void {
    const dir = lstatSync(this.dir);
    if (!dir.isDirectory() || (process.getuid && (dir.uid !== process.getuid() || dir.mode & 0o077))) {
      throw new Error("Dispatch phone directory must be private.");
    }
  }

  private clear(): void {
    this.version = this.last = "";
    this.receipt = undefined;
    rmSync(this.snapshot, { force: true });
    rmSync(this.edit, { force: true });
  }

  configure(input: {} | { set: Access | null; previous: Access | null }) {
    if ("set" in input) {
      if (this.applying) throw new Error("Phone edit in progress.");
      if (JSON.stringify(input.previous) !== JSON.stringify(this.grant)) throw new Error("Phone settings changed.");
      const next = input.set;
      if (next && !next.projects.every(id => this.store.projects.some(p => p.id === id))) throw new Error("Unknown project.");
      mkdirSync(this.dir, { recursive: true, mode: 0o700 });
      this.check();
      this.clear();
      if (next) write(this.settings, next);
      else rmSync(this.settings, { force: true });
      this.grant = next;
    }
    return { access: this.grant };
  }

  async sync(): Promise<void> {
    const grant = this.grant;
    if (!grant || this.stopped) return;
    this.check();
    if (existsSync(this.edit)) {
      let input: z.infer<typeof request>;
      try {
        input = request.parse(read(this.edit));
      } finally {
        rmSync(this.edit, { force: true });
      }
      // Consume the version before applying even a create. Restarts never reuse versions.
      const valid = input.version === this.version;
      this.version = "";
      let ok = false;
      try {
        await this.store.transaction(board => {
          if (this.stopped || !valid || grant !== this.grant || input.expires <= Date.now() ||
              input.expires > Date.now() + 15000) throw new Error("Expired phone edit.");
          this.applying = true;
          return phoneEdit(this.store, board, grant, input.change, this.api);
        });
        ok = true;
      } catch (error) {
        console.error("Dispatch phone edit rejected", error);
      } finally {
        this.applying = false;
      }
      if (grant !== this.grant || this.stopped) return;
      this.receipt = { id: input.id, ok };
    }
    const board = await phoneBoard(this.store, grant, this.api);
    if (grant !== this.grant || this.stopped) return;
    const data = JSON.stringify(board);
    if (this.version && this.last === data && existsSync(this.snapshot)) {
      const now = new Date();
      utimesSync(this.snapshot, now, now);
      return;
    }
    const version = randomUUID();
    write(this.snapshot, { fingerprint: grant.fingerprint, version, board, receipt: this.receipt });
    this.version = version;
    this.last = data;
  }

  start(): () => void {
    let running = false;
    const tick = async () => {
      if (running) return;
      running = true;
      try { await this.sync(); }
      catch (error) { console.error("Dispatch phone sync failed", error); }
      finally { running = false; }
    };
    const timer = setInterval(tick, 2000);
    return () => {
      this.stopped = true;
      clearInterval(timer);
      if (this.grant) { this.check(); this.clear(); }
    };
  }
}
