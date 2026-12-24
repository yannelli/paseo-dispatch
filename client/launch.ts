import { z } from "zod";
import type { Harness, Launch } from "../shared/launch";

export const preferences = z.object({
  provider: z.string().optional(),
  providerPreferences: z.record(z.string(), z.object({
    model: z.string().optional(), mode: z.string().optional(),
    thinkingByModel: z.record(z.string(), z.string()).optional(),
  })).optional(),
});

type Preferences = z.infer<typeof preferences>;

export function selection(list: Harness[], saved: Preferences, picks: Partial<Launch>) {
  const provider = picks.provider || saved.provider || list.find(h => h.id === "pi")?.id || list[0]?.id;
  const harness = list.find(h => h.id === provider);
  const pref = saved.providerPreferences?.[provider];
  const wanted = picks.model || pref?.model;
  const modelId = wanted && wanted !== "default" ? wanted : harness?.models.find(m => m.isDefault)?.id ?? harness?.models[0]?.id;
  const model = harness?.models.find(m => m.id === modelId);
  const modeId = picks.modeId || pref?.mode || (harness?.modes.length ? harness.defaultMode || harness.modes[0].id : undefined);
  const effortId = picks.thinkingOptionId || (model && pref?.thinkingByModel?.[model.id]) ||
    (model?.efforts.length ? model.defaultEffort || model.efforts[0].id : undefined);
  const mode = harness?.modes.find(m => m.id === modeId);
  const effort = model?.efforts.find(e => e.id === effortId);
  const validMode = harness?.modes.length ? mode : !modeId || modeId === "default";
  const launch: Launch | undefined = harness && model && validMode && (model.efforts.length ? effort : !effortId)
    ? { provider, model: model.id, ...(mode && { modeId: mode.id }), ...(effort && { thinkingOptionId: effort.id }) }
    : undefined;
  return { harness, model, mode, effort, launch };
}
