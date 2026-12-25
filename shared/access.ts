import { z } from "zod";

export const operation = z.enum(["list", "add", "claim", "progress", "release", "complete", "ask", "task_icon", "project_icon"]);
export const mode = z.enum(["full", "read", "restricted", "disabled"]);
export const access = z.strictObject({
  mode, allowed: z.array(operation).max(operation.options.length),
  publish: z.boolean(), actions: z.boolean(),
}).refine(value => value.publish || !value.actions, "Enable snapshots before accepting actions.");
export type Access = z.infer<typeof access>;
export type Operation = z.infer<typeof operation>;

export function initialAccess(mode: Access["mode"] = "disabled"): Access {
  return { mode, allowed: ["list"], publish: false, actions: false };
}

export function permits(enabled: boolean, access: Access | undefined, operation: Operation): boolean {
  if (!enabled || !access) return false;
  return access.mode === "full" || (access.mode === "read" && operation === "list") ||
    (access.mode === "restricted" && access.allowed.includes(operation));
}

export function canHandoff(enabled: boolean, access?: Access): boolean {
  return permits(enabled, access, "list") && permits(enabled, access, "complete");
}
