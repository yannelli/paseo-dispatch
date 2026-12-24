import { Icon, ScrollView } from "@getpaseo/plugin/client/ui";
import { useState } from "react";
import { Pressable, View } from "react-native";
import type { Board } from "../shared/dispatch";
import { age } from "./board";
import { Button, Ink, row, useUI } from "./ui";

type Patch = Board["patch"];

export function PatchAlert({ patch }: { patch: Patch }) {
  const { c } = useUI();
  if (!patch.error && !patch.stale && patch.lastRun) return null;
  return <View accessibilityRole="alert" style={{ ...row, padding: 16, gap: 12 }}>
    <Icon name="AlertTriangle" color={c.statusDanger} size={18} />
    <View style={{ flex: 1, gap: 4 }}>
      <Ink style={{ fontWeight: "600" }}>{patch.error ? "Patch report unavailable" :
        patch.lastRun ? "Patch report overdue" : "No Patch report yet"}</Ink>
      <Ink muted>{patch.lastRun ? "Showing the last successful report." : "PR coverage is unavailable."}</Ink>
    </View>
  </View>;
}

const results = { changed: "Changes", quiet: "No changes", failed: "Failed" };

export function PatchStatus({ patch, refresh, busy }: { patch: Patch; refresh: () => void; busy: boolean }) {
  const [expanded, setExpanded] = useState(false);
  const { c, tone, meta } = useUI();
  const elapsed = patch.lastRun && age(patch.lastRun);
  const when = elapsed === "now" ? "just now" : elapsed + " ago";
  const fontSize = meta;
  const runs = patch.runs.slice(0, 14);
  return <View style={{ marginHorizontal: 12, marginTop: 8, paddingLeft: 4, maxHeight: "38%", borderTopWidth: 1, borderColor: tone.divider }}>
    <View style={row}>
      <Pressable accessibilityRole="button" accessibilityLabel="Patch run history"
        accessibilityState={{ expanded }} onPress={() => setExpanded(!expanded)}
        style={{ ...row, flex: 1, minHeight: 44, gap: 6, paddingLeft: 4 }}>
        <Icon name="ScanLine" size={17} color={tone.muted} />
        <Ink muted style={{ fontSize, flexShrink: 1 }}>
          {patch.lastRun ? `Patch · ${patch.repos} ${patch.repos === 1 ? "repo" : "repos"} · ${when}` : "Patch · No report"}
        </Ink>
        <Icon name={expanded ? "ChevronUp" : "ChevronDown"} size={14} color={c.foregroundMuted} />
      </Pressable>
      <Button label={busy ? "Refreshing digest" : "Refresh digest"} icon="RefreshCw" iconOnly onPress={refresh} disabled={busy} />
    </View>
    {expanded && <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={{ paddingHorizontal: 4 }}>
      {!runs.length && <Ink muted>No runs logged.</Ink>}
      {runs.map(({ at, status }, index) => <View key={at + index} style={{
        ...row, gap: 8, paddingVertical: 8, borderTopWidth: 1, borderColor: c.border,
      }}>
        <Ink muted style={{ fontSize, flex: 1 }}>{new Date(at).toLocaleString()}</Ink>
        <Ink style={{ fontSize, color: status === "failed" ? c.statusDanger : c.foreground }}>{results[status]}</Ink>
      </View>)}
    </ScrollView>}
  </View>;
}
