import type { PluginHandlerContext } from "@getpaseo/plugin/server";

type Api = PluginHandlerContext["paseo"];

export async function toolPolicy(api: Api) {
  const { config } = await api.config.get();
  const enabled = config.tools?.enabled ?? config.mcp.injectIntoAgents;
  return (provider: string) => {
    const policy = config.providers[provider]?.paseoTools;
    return {
      enabled: enabled && policy?.enabled !== false,
      disabled: policy?.disabledTools ?? [],
    };
  };
}
