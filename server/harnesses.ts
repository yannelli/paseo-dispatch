import type { PluginHandlerContext } from "@getpaseo/plugin/server";
import type { Harness, Launch } from "../shared/launch";
import { toolPolicy } from "./tool-policy";

type Api = PluginHandlerContext["paseo"];

export async function harnesses(api: Api, cwd: string): Promise<Harness[]> {
  const [{ entries }, policy] = await Promise.all([
    api.providers.waitForReady({ cwd, timeoutMs: 12000 }), toolPolicy(api),
  ]);
  const result: Harness[] = [];
  for (const entry of entries) {
    if (!entry.enabled || entry.status !== "ready" || !entry.models?.length) continue;
    const { enabled, disabled } = policy(entry.provider);
    if (!enabled || disabled.includes("dispatch_list") || disabled.includes("dispatch_update")) continue;
    result.push({
      id: entry.provider, label: entry.label || entry.provider,
      modes: (entry.modes ?? []).map(({ id, label }) => ({ id, label })),
      defaultMode: entry.defaultModeId ?? undefined,
      models: entry.models.map(model => ({
        id: model.id, label: model.label, isDefault: !!model.isDefault,
        efforts: (model.thinkingOptions ?? []).map(({ id, label }) => ({ id, label })),
        defaultEffort: model.defaultThinkingOptionId ?? undefined,
      })),
    });
  }
  return result;
}

function valid(options: { id: string }[], choice?: string): boolean {
  return options.length ? options.some(option => option.id === choice) : choice === undefined;
}

export async function resolveLaunch(api: Api, cwd: string, input?: Launch) {
  if (!input) throw new Error("Choose a harness and model.");
  const { provider, model, modeId, thinkingOptionId } = input;
  const harness = (await harnesses(api, cwd)).find(h => h.id === provider);
  const selected = harness?.models.find(m => m.id === model);
  if (!harness || !selected || !valid(harness.modes, modeId) || !valid(selected.efforts, thinkingOptionId)) {
    throw new Error("Agent settings changed. Choose again.");
  }
  return {
    owner: harness.label.slice(0, 60),
    config: { provider: provider + "/" + model, ...(modeId && { modeId }), ...(thinkingOptionId && { thinkingOptionId }) },
  };
}
