import { realpathSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { isAbsolute, join, relative, sep } from "node:path";
import { randomUUID } from "node:crypto";
import { initialAccess } from "../shared/access";
import type { Project } from "../shared/dispatch";

export function initialProjects(home: string, reviewFolder: string): Project[] {
  return [
    { id: "patch", name: "PR attention", roots: [join(home, "automations/pr-attention"), reviewFolder] },
    { id: "pi-rust", name: "pi-rust", roots: [
      join(home, "automations/pi-rust-lead"),
      join(home, "workspace/pi-rust"),
      join(home, "workspace/pi-rust-extensions"),
    ] },
  ].map(project => ({ ...project, access: initialAccess("full") }));
}

function contains(root: string, path: string): boolean {
  const tail = relative(root, path);
  return tail !== ".." && !tail.startsWith(".." + sep) && !isAbsolute(tail);
}

export function scopeFor(projects: Project[], cwd: string): Project | undefined {
  if (!isAbsolute(cwd)) return;
  let actual: string;
  try {
    actual = realpathSync(cwd);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return;
    throw error;
  }
  // Changed or symlinked roots must not expand the configured scope.
  const matching = projects.filter(p => p.roots.some(root => contains(root, actual)));
  if (matching.length === 1) return matching[0];
}

export function addProject(projects: Project[], name: string, root: string): void {
  if (!isAbsolute(root)) throw new Error("Choose an absolute project folder.");
  let path: string;
  try {
    path = realpathSync(root);
    if (!statSync(path).isDirectory()) throw new Error("Not a directory.");
  } catch (error) {
    console.error("Dispatch project folder:", error);
    throw new Error("Project folder unavailable.");
  }
  const home = realpathSync(homedir());
  if (!contains(home, path) || relative(home, path).split(sep).length < 2 ||
      relative(home, path).startsWith(".")) {
    throw new Error("Choose a project inside your workspace.");
  }
  if (projects.some(p => p.name.toLowerCase() === name.toLowerCase())) {
    throw new Error("Project name already used.");
  }
  if (projects.some(p => p.roots.some(r => contains(r, path) || contains(path, r)))) {
    throw new Error("Folder overlaps an existing project.");
  }
  projects.push({ id: randomUUID(), name, roots: [path], access: initialAccess() });
}
