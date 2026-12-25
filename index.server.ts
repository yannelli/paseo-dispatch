import type { PluginServerContext } from "@getpaseo/plugin/server";
import { boardRpc, candidatesRpc, changeRpc } from "./shared/dispatch";
import { attachAgents } from "./server/agents";
import { harnessesRpc } from "./shared/launch";
import { harnesses } from "./server/harnesses";
import { apply, candidates, launchPath } from "./server/changes";
import { phoneRpc } from "./shared/phone";
import { Phone } from "./server/phone";
import { Store } from "./server/store";

export default function contribute(server: PluginServerContext) {
  const store = new Store();
  const phone = new Phone(store);
  server.handle(phoneRpc, (input, { paseo }) => {
    phone.api = paseo;
    return phone.configure(input);
  });
  server.handle(boardRpc, (_, { paseo }) => {
    phone.api = paseo;
    return store.transaction();
  });
  server.addHook("agent.open.before", async (_, { paseo }) => { phone.api = paseo; });
  server.handle(changeRpc, (change, { paseo }) => store.transaction(draft => apply(draft, change, paseo, store)));
  server.handle(candidatesRpc, ({ projectId }, { paseo }) => candidates(paseo, store, projectId));
  server.handle(harnessesRpc, ({ projectId }, { paseo }) => harnesses(paseo, launchPath(store, projectId)));
  attachAgents(server, store);
  return phone.start();
}
