import { defineRpc } from "@getpaseo/plugin";
import { z } from "zod";

export const access = z.strictObject({
  fingerprint: z.string().regex(/^[0-9A-F]{20}$/),
  projects: z.array(z.string().min(1)).min(1),
  assignments: z.boolean(),
});
export type Access = z.infer<typeof access>;

export const phoneRpc = defineRpc({
  name: "dispatch.phone",
  input: z.union([z.strictObject({}), z.strictObject({ set: access.nullable(), previous: access.nullable() })]),
  output: z.object({ access: access.nullable() }),
});
