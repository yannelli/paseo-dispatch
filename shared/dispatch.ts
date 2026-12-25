import { defineRpc } from "@getpaseo/plugin";
import { z } from "zod";
import { access } from "./access";
import { launch } from "./launch";
import { mark, projectIcon, taskStyle } from "./visuals";

const id = z.string().min(1).max(250);
const singleLine = z.string().trim().min(1).regex(/^[^\r\n]+$/, "Use one line.");
export const title = singleLine.max(100);
export const note = singleLine.max(240);
export const reason = z.enum(["risk", "ambiguous"]);
export const status = z.enum(["inbox", "todo", "working", "decision", "watching", "done"]);
export const project = z.object({
  id, name: z.string(), roots: z.array(z.string()), access: access.optional(),
  icon: projectIcon.optional(), agentIcon: mark.optional(), iconRevision: z.number().int().nonnegative().optional(),
});
export const item = z.object({
  id, projectId: id, revision: z.number().int().positive(),
  kind: z.enum(["pr", "issue", "discussion", "todo", "message"]),
  title: z.string(), summary: z.string(), status, reason: reason.nullable(),
  url: z.string().nullable(), ref: z.string().nullable(), source: z.enum(["patch", "agent", "user"]),
  agentId: id.nullable(), owner: z.string().nullable(), createdAt: z.string(), updatedAt: z.string(),
  question: note.optional(), ...taskStyle.shape,
  review: z.object({ author: z.string(), head: z.string(), change: z.string(), risks: z.array(z.string()) }).optional(),
  history: z.array(z.object({ at: z.string(), actor: z.string(), text: z.string() })),
});
const accessRevision = z.number().int().nonnegative();
export const board = z.object({
  agentTools: z.boolean().default(true), accessRevision: accessRevision.default(0),
  projects: z.array(project), items: z.array(item),
  patch: z.object({
    lastRun: z.string().nullable(), repos: z.number().int(),
    error: z.string().nullable(), stale: z.boolean(),
    runs: z.array(z.object({ at: z.string(), status: z.enum(["changed", "quiet", "failed"]) })),
  }),
});
const target = z.object({ id, revision: z.number().int().positive() });
export const change = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("agentTools"), revision: accessRevision, enabled: z.boolean() }),
  z.strictObject({ action: z.literal("projectAccess"), revision: accessRevision, projectId: id, access }),
  z.object({ action: z.literal("create"), projectId: id, title, summary: note.optional(), ...taskStyle.shape }),
  z.object({ action: z.literal("projectIcon"), projectId: id, revision: z.number().int().nonnegative(), icon: projectIcon.nullable() }),
  z.object({ action: z.literal("project"), name: singleLine.max(40), root: z.string().trim().min(1).max(500) }),
  target.extend({ action: z.literal("move"), status: z.enum(["todo", "watching", "done", "inbox"]), note: note.optional() }),
  target.extend({ action: z.literal("note"), note }),
  target.extend({
    action: z.literal("assign"), agentId: id, replaceAgentId: id.optional(), note: note.optional(), launch: launch.optional(),
  })
    .strict().refine(input => (input.agentId === "new") === !!input.launch, "Check agent settings."),
]);
export const candidate = z.object({ id, name: z.string(), status: z.string() });
export type Candidate = z.infer<typeof candidate>;
export type Board = z.infer<typeof board>;
export type Change = z.infer<typeof change>;
export type Item = z.infer<typeof item>;
export type Project = z.infer<typeof project>;
export type Status = z.infer<typeof status>;

export const boardRpc = defineRpc({ name: "dispatch.board", input: z.object({}), output: board });
export const changeRpc = defineRpc({ name: "dispatch.change", input: change, output: board });
export const candidatesRpc = defineRpc({
  name: "dispatch.candidates", input: z.object({ projectId: id }), output: z.array(candidate),
});
