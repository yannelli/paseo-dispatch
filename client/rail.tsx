import { Icon } from "@getpaseo/plugin/client/ui";
import { View } from "react-native";
import type { Board, Item } from "../shared/dispatch";
import { age } from "./board";
import { Button, Ink, row, useUI } from "./ui";

const stops = ["UserRound", "Bot", "Clock"] as const;

export function Rail({ item, selected }: { item?: Item; selected?: boolean }) {
  const { c } = useUI();
  const stop = item?.status === "working" ? 1 : item?.status === "watching" ? 2 : 0;
  const decision = item?.status === "decision";
  const risk = decision && item.reason === "risk";
  const ring = stop === 2 || (decision && !risk);
  const color = decision ? c.statusWarning : c.foregroundMuted;
  const size = decision || item?.status === "inbox" ? 10 : ring ? 8 : 6;
  return <View style={{ ...row, width: 44, height: 20, justifyContent: "center" }}
    accessible={!item} accessibilityLabel={!item ? "You, agent, waiting" : undefined}>
    {selected && <View style={{ position: "absolute", width: 28, height: 1, backgroundColor: c.foreground }} />}
    {stops.map((icon, index) =>
      <View key={icon} style={{ width: 14, alignItems: "center" }}>
        {!item ? <Icon name={icon} color={c.foregroundMuted} size={12} />
          : index !== stop || (item.status === "inbox" && !item.review)
            ? <View style={{ width: 3, height: 3, backgroundColor: c.foregroundMuted, opacity: 0.35, borderRadius: 2 }} />
          : item.status === "working" || item.status === "done"
            ? <Icon name={item.status === "working" ? "Bot" : "Check"} color={selected ? c.foreground : color} size={14} />
            : <View style={{ width: size, height: size, borderRadius: risk ? 1 : size,
                transform: [{ rotate: risk ? "45deg" : "0deg" }],
                borderWidth: ring ? 2 : 0, borderColor: color,
                backgroundColor: ring ? selected ? c.surface2 : c.surface0 : item.status === "inbox" ? c.foreground : color }} />}
      </View>)}
  </View>;
}

type Patch = Board["patch"];

export function PatchAlert({ patch }: { patch: Patch }) {
  const { c, meta } = useUI();
  if (!patch.error && !patch.stale && patch.lastRun) return null;
  return <View accessibilityRole="alert" style={{ ...row, paddingHorizontal: 10, gap: 8, paddingVertical: 10 }}>
    <View style={{ width: 44, paddingLeft: 3 }}>
      <View style={{ width: 10, height: 10, backgroundColor: c.statusDanger }} />
    </View>
    <View style={{ flex: 1 }}>
      <Ink style={{ fontWeight: "600" }}>{patch.error ? "Patch report unavailable" :
        patch.lastRun ? "Patch digest is stale" : "No Patch digest yet"}</Ink>
      <Ink muted style={{ fontSize: meta }}>{patch.lastRun
        ? "Showing the last successful digest." : "PR coverage is unavailable."}</Ink>
    </View>
  </View>;
}

export function Horizon({ patch, refresh, busy }: { patch: Patch; refresh: () => void; busy: boolean }) {
  const { c, meta } = useUI();
  const ticks = patch.runs.slice(0, 14).reverse();
  return <View style={{ ...row, gap: 10, paddingLeft: 16, paddingRight: 8, marginTop: 6,
    borderBottomColor: c.foregroundMuted, borderBottomWidth: 1 }}>
    <Ink style={{ fontSize: meta, fontWeight: "600" }}>Patch</Ink>
    {ticks.length > 0 && <View accessible accessibilityLabel={`Patch runs, oldest first: ${ticks.map(t => t.status).join(", ")}`}
      style={{ ...row, gap: 3, height: 16, alignItems: "flex-end" }}>
      {ticks.map(({ status, at }, i) => <View key={at + i} style={{ width: 3,
        height: status === "quiet" ? 6 : 14, backgroundColor: status === "failed"
          ? c.statusDanger : status === "changed" ? c.foreground : c.foregroundMuted }} />)}
    </View>}
    <Ink muted style={{ fontSize: meta, flex: 1, textAlign: "right" }}>{patch.lastRun
      ? `${patch.repos} repo${patch.repos === 1 ? "" : "s"} · ${age(patch.lastRun)}` : "No successful run"}</Ink>
    <Button label={busy ? "Refreshing digest" : "Refresh digest"} icon="RefreshCw" iconOnly onPress={refresh} disabled={busy} />
  </View>;
}
