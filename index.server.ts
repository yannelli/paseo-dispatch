import type { PluginServerContext } from "@getpaseo/plugin/server";
import { boardRpc, candidatesRpc, changeRpc } from "./shared/dispatch";
import { attachAgents } from "./server/agents";
import { harnessesRpc } from "./shared/launch";
import { harnesses } from "./server/harnesses";
import { apply, candidates, launchPath } from "./server/changes";
import { Store } from "./server/store";

export default function contribute(server: PluginServerContext) {
  const store = new Store();
  server.handle(boardRpc, () => store.transaction());
  server.handle(changeRpc, (change, { paseo }) => store.transaction(draft => apply(draft, change, paseo, store)));
  server.handle(candidatesRpc, ({ projectId }, { paseo }) => candidates(paseo, store, projectId));
  server.handle(harnessesRpc, ({ projectId }, { paseo }) => harnesses(paseo, launchPath(store, projectId)));
  attachAgents(server, store);
  return () => {};
}
