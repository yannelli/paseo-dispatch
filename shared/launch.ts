import { defineRpc } from "@getpaseo/plugin";
import { z } from "zod";

const key = z.string().min(1).max(512);
export const launch = z.strictObject({
  provider: key, model: key, modeId: key.optional(), thinkingOptionId: key.optional(),
});
const option = z.object({ id: key, label: z.string() });
const harness = option.extend({
  modes: z.array(option), defaultMode: key.optional(),
  models: z.array(option.extend({
    efforts: z.array(option), defaultEffort: key.optional(), isDefault: z.boolean(),
  })),
});
export type Harness = z.infer<typeof harness>;
export type Launch = z.infer<typeof launch>;

export const harnessesRpc = defineRpc({
  name: "dispatch.harnesses", input: z.object({ projectId: key }), output: z.array(harness),
});
