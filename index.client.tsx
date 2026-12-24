import type { PluginClientContext, PluginSidebarItemProps } from "@getpaseo/plugin/client";
import { SidebarRow } from "@getpaseo/plugin/client/ui";
import { dispatchIcon } from "./client/artwork";
import { DispatchScreen } from "./client/screen";

const screenId = "dispatch";
function DispatchItem({ currentScreen, openScreen }: PluginSidebarItemProps) {
  return (
    <SidebarRow
      icon={dispatchIcon}
      active={currentScreen?.screenId === screenId}
      onPress={() => openScreen({ screenId })}
    />
  );
}

export default function contribute(client: PluginClientContext) {
  client.addScreen({ id: screenId, title: "Dispatch", Component: DispatchScreen });
  client.addSidebarHeaderItem({ id: screenId, title: "Dispatch", Component: DispatchItem });
  client.addCommandCenterItem({
    id: "open-dispatch",
    context: "global",
    icon: dispatchIcon,
    title: "Open Dispatch",
    keywords: ["inbox", "PRs", "todos", "decisions", "Patch"],
    onSelect: ({ openScreen }) => openScreen({ screenId }),
  });
  return () => {};
}
