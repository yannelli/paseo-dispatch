import { Icon } from "@getpaseo/plugin/client/ui";
import { useState, type ReactNode } from "react";
import { View } from "react-native";
import type { Item } from "../shared/dispatch";
import { recommendation } from "./brief";
import { Button, Ink, row, useUI } from "./ui";

export function Review({ review, summary }: { review: NonNullable<Item["review"]>; summary: string }) {
  const [expanded, expand] = useState(false);
  const { tone, base, sm, meta } = useUI();
  const { author, head, change, risks } = review;
  const advice = recommendation(summary);
  return <View style={{ backgroundColor: tone.subtle, borderRadius: 20, padding: 18, gap: 15 }}>
    <View style={{ ...row, gap: 12 }}>
      <Icon name="Bot" size={22} color={tone.primary} />
      <Ink style={{ flex: 1, fontWeight: "600", fontSize: base + 2, lineHeight: base + 8 }}>{advice || summary}</Ink>
    </View>
    {expanded && <View style={{ gap: 12 }}>
      {!!change && <Ink style={{ lineHeight: sm + 7 }}>{change}</Ink>}
      {advice && <Ink style={{ lineHeight: sm + 7 }}>{summary}</Ink>}
    </View>}
    {!!risks.length && <View style={{ borderTopWidth: 1, borderColor: tone.divider, paddingTop: 15, gap: 10 }}>
      {risks.slice(0, expanded ? risks.length : 1).map((risk, index) =>
        <View key={index} style={{ flexDirection: "row", gap: 12 }}>
          <View style={{ width: 22, alignItems: "center", paddingTop: 2 }}>
            {expanded ? <Ink style={{ fontWeight: "600", color: tone.amber }}>{index + 1}</Ink>
              : <Icon name="AlertTriangle" color={tone.amber} size={19} />}
          </View>
          <Ink style={{ flex: 1, fontSize: Math.max(sm, 15), lineHeight: sm + 8 }}>{risk}</Ink>
        </View>)}
    </View>}
    {expanded && <Ink muted style={{ fontSize: meta }}>{[author && "@" + author, head.slice(0, 8)].filter(Boolean).join("  ·  ")}</Ink>}
    <View style={{ ...row, marginVertical: -7, marginLeft: -8 }}>
      <Button label={expanded ? "Hide review" : risks.length > 1 ? `Show all ${risks.length} risks` : "Show review"}
        icon={expanded ? "ChevronUp" : "ChevronDown"} link onPress={() => expand(!expanded)} />
    </View>
  </View>;
}

export function RecordDetails({ item, extras }: { item: Item; extras: ReactNode }) {
  const { tone, sm, meta } = useUI();
  const [open, setOpen] = useState(false);
  const [showHistory, setHistory] = useState(false);
  const history = item.history.filter((event, index) => index !== item.history.length - 1 ||
    (event.text !== item.summary && event.text !== item.question && event.text !== "Created"));
  return <View style={{ gap: 12, borderTopWidth: 1, borderTopColor: tone.divider, paddingTop: 12 }}>
    <View style={{ ...row, flexWrap: "wrap", gap: 6, marginLeft: -8 }}>
      {extras}
      <Button label={open ? "Hide details" : item.ref ? "Source details" : "Task details"}
        icon={open ? "ChevronUp" : "ChevronDown"} onPress={() => setOpen(!open)} />
      {history.length > 1 && <Button label={showHistory ? "Hide history" : "History"} icon="History"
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
