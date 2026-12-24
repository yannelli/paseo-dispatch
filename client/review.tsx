import { Icon } from "@getpaseo/plugin/client/ui";
import { useState, type ReactNode } from "react";
import { View } from "react-native";
import type { Item } from "../shared/dispatch";
import { patchIcon } from "./artwork";
import { age } from "./board";
import { recommendation } from "./brief";
import { Button, Ink, row, useUI } from "./ui";

export function Review({ review, summary, at }: { review: NonNullable<Item["review"]>; summary: string; at: string }) {
  const [expanded, expand] = useState(false);
  const { tone, base, sm, compact } = useUI();
  const { change, risks } = review;
  const advice = recommendation(summary);
  const elapsed = age(at);
  return <View style={{ gap: 16 }}>
    <View style={{ ...row, gap: compact ? 12 : 16 }}>
      <Icon icon={patchIcon} size={48} color={tone.primary} />
      <View style={{ flex: 1, gap: 4 }}>
        <Ink style={{ fontWeight: "600", fontSize: base + (compact ? 1 : 3), lineHeight: base + 8 }}>{advice || summary}</Ink>
        <Ink muted>Reviewed {elapsed === "now" ? "just now" : elapsed + " ago"}</Ink>
      </View>
    </View>
    <View style={{ marginLeft: compact ? 0 : 64 }}>
      {!!change && <Ink style={{ fontSize: compact ? base : base + 1, lineHeight: compact ? 24 : 28, color: tone.copy }}>{change}</Ink>}
      {risks.slice(0, expanded ? risks.length : 1).map((risk, index) =>
        <View key={index} style={{ flexDirection: "row", marginTop: 16, gap: 12 }}>
          <View style={{ width: 20, alignItems: "center", paddingTop: 2 }}>
            {expanded ? <Ink style={{ fontWeight: "600", color: tone.amber }}>{index + 1}</Ink>
              : <Icon name="AlertTriangle" color={tone.amber} size={19} />}
          </View>
          <Ink style={{ flex: 1, fontSize: compact ? 15 : base, lineHeight: 24 }}>{risk}</Ink>
        </View>)}
      {expanded && advice && <Ink style={{ marginTop: 16, lineHeight: sm + 8 }}>{summary}</Ink>}
      {(risks.length > 1 || advice) && <View style={{ ...row, marginLeft: risks.length ? 32 : 0 }}>
        <Button label={expanded ? "Hide review" : risks.length > 1 ? `Show all ${risks.length} risks` : "Show review"}
          icon={expanded ? "ChevronUp" : "ChevronDown"} link small onPress={() => expand(!expanded)} />
      </View>}
    </View>
  </View>;
}

export function RecordDetails({ item, extras }: { item: Item; extras: ReactNode }) {
  const { compact, sm, meta } = useUI();
  const [open, setOpen] = useState(false);
  const [showHistory, setHistory] = useState(false);
  const history = item.history.filter((event, index) => index !== item.history.length - 1 ||
    (event.text !== item.summary && event.text !== item.question && event.text !== "Created"));
  return <View style={{ gap: 12 }}>
    <View style={{ ...row, flexWrap: "wrap", columnGap: compact ? 12 : 24, rowGap: 4 }}>
      {extras}
      <Button link small={compact} label={open ? "Hide details" : item.ref ? "Source details" : "Task details"}
        icon={open ? "ChevronUp" : "ChevronDown"} onPress={() => setOpen(!open)} />
      {history.length > 1 && <Button link small={compact} label={showHistory ? "Hide history" : "History"} icon="History"
        onPress={() => setHistory(!showHistory)} />}
    </View>
    {open && <View style={{ gap: 12 }}>
      {item.ref && <Ink muted>{item.ref}</Ink>}
      <Ink style={{ lineHeight: sm + 7 }}>{item.title}</Ink>
      {[
        ["Owner", item.owner || (item.status === "todo" ? "You" : "Unassigned")],
        ["Created", new Date(item.createdAt).toLocaleDateString()],
        ["Updated", new Date(item.updatedAt).toLocaleString()],
      ].map(([label, value]) => <View key={label} style={{ ...row, gap: 12 }}>
        <Ink muted style={{ fontSize: meta }}>{label}</Ink>
        <Ink style={{ flex: 1, fontSize: meta, textAlign: "right" }}>{value}</Ink>
      </View>)}
    </View>}
    {!!history.length && history.slice(0, showHistory ? history.length : 1).map((event, index) =>
      <View key={event.at + index} style={{ gap: 6, paddingVertical: 6 }}>
        <View style={{ ...row, gap: 8 }}>
          <Ink style={{ flex: 1, fontWeight: "600" }}>{event.actor}</Ink>
          <Ink style={{ fontSize: meta }} muted>{new Date(event.at).toLocaleString()}</Ink>
        </View>
        <Ink style={{ lineHeight: sm + 7 }}>{event.text}</Ink>
      </View>)}
  </View>;
}
