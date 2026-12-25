import type { PluginServerContext } from "@getpaseo/plugin/server";
import { boardRpc, candidatesRpc, changeRpc } from "./shared/dispatch";
import { attachAgents } from "./server/agents";
import { harnessesRpc } from "./shared/launch";
import { harnesses } from "./server/harnesses";
import { apply, candidates, launchPath } from "./server/changes";
import { phoneRpc } from "./shared/phone";
import { Phone } from "./server/phone";
import { DispatchBridge } from "./server/bridge";
import { Store } from "./server/store";

export default function contribute(server: PluginServerContext) {
  const store = new Store();
  const phone = new Phone(store);
  const bridge = new DispatchBridge(store);
  server.handle(phoneRpc, (input, { paseo }) => {
    phone.api = paseo;
    return phone.configure(input);
  });
  server.handle(boardRpc, (_, { paseo }) => {
    phone.api = paseo;
    return store.transaction();
  });
  server.addHook("agent.open.before", async (_, { paseo }) => { phone.api = paseo; });
  server.handle(changeRpc, async (change, { paseo }) => {
    const board = await store.transaction(draft => apply(draft, change, paseo, store));
    if (change.action === "projectAccess") bridge.publish();
    return board;
  });
  server.handle(candidatesRpc, ({ projectId }, { paseo }) => candidates(paseo, store, projectId));
  server.handle(harnessesRpc, ({ projectId }, { paseo }) => harnesses(paseo, launchPath(store, projectId)));
  attachAgents(server, store);
  const stopBridge = bridge.start();
  const stopPhone = phone.start();
  return () => { stopBridge(); stopPhone(); };
}
