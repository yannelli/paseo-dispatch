import { Icon } from "@getpaseo/plugin/client/ui";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { age, type Entry } from "./board";
import { activity, location, recommendation, subject } from "./brief";
import { MarkIcon, SymbolIcon, SymbolLabel } from "./marks";
import { priorities, rowSymbol, stateSymbol, symbols, tint } from "./symbols";
import { fill, Ink, row, useUI } from "./ui";

type Props = {
  entry: Entry; project: string; selected: boolean; last: boolean;
  pending: boolean; open: () => void;
};

export function QueueRow({ entry: { item, event }, project, last, selected, pending, open }: Props) {
  const { c, tone, sm, base, meta, gutter, split } = useUI();
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  const decision = !event && item.status === "decision";
  const review = !event && item.status === "inbox";
  const risk = decision && item.reason === "risk";
  const title = subject(item.title);
  const source = location(item, project);
  const elapsed = age(event?.at ?? item.updatedAt);
  const outcome = event ? activity(event) : null;
  const advice = review && item.review ? recommendation(item.summary) : null;
  const question = decision ? item.question || item.summary : null;
  const state = stateSymbol(item);
  const status = outcome ?? (item.status === "working" && item.owner || state.label);
  const spec = rowSymbol(item, outcome);
  const mark = item.icon ?? (item.category && { preset: item.category });
  const priority = !event && item.priority && item.priority !== "normal" ? priorities[item.priority] : null;
  const label = risk ? "Risk" : decision ? "Question" : item.category && !event ? symbols[item.category].label : null;
  const urgent = decision || review;
  const summary = question || advice;
  const inset = split ? 16 : 8;
  const accent = risk ? tone.red : decision ? tone.amber : tone.review;
  return <Pressable accessibilityRole="button" accessibilityState={{ selected, disabled: pending }}
    accessibilityLabel={[status, source, item.category, priority?.label, title, summary, elapsed].filter(Boolean).join(", ")}
    disabled={pending} onPress={open} onFocus={() => setFocus(true)} onBlur={() => setFocus(false)}
    onHoverIn={() => setHover(true)} onHoverOut={() => setHover(false)}
    style={({ pressed }) => ({
      flexDirection: "row", gap: 12, marginHorizontal: gutter - inset, paddingHorizontal: inset,
      paddingVertical: urgent ? 16 : 12, borderRadius: 12,
      backgroundColor: pressed || selected ? tone.selected : hover || focus ? tone.field : "transparent",
      opacity: pending && selected ? 0.65 : 1,
    })}>
    {!last && !selected && <View style={{ position: "absolute", bottom: 0, left: inset + 32, right: inset,
      height: 1, backgroundColor: tone.divider }} />}
    <View style={{ width: 20, height: 24, alignItems: "center", justifyContent: "center" }}>
      {mark && !event && item.status === "todo" ? <MarkIcon mark={mark} size={20} />
        : urgent ? <Icon name={spec.name} size={19} color={accent} /> : <SymbolIcon spec={spec} size={18} />}
    </View>
    <View style={{ ...fill, gap: 4 }}>
      <View style={{ ...row, alignItems: "flex-start", gap: 8 }}>
        <Ink style={{ ...fill, fontWeight: "600", fontSize: base, letterSpacing: -0.25,
          lineHeight: base + 8 }}>{title}</Ink>
        <Ink muted style={{ fontSize: meta, paddingTop: 2 }}>{elapsed}</Ink>
      </View>
      {!!summary && summary !== item.title &&
        <Ink lines={3} style={{ fontSize: Math.max(15, sm), color: tone.copy, lineHeight: 24 }}>{summary}</Ink>}
      <View style={{ ...row, flexWrap: "wrap", columnGap: 8, rowGap: 4 }}>
        {label && <Ink style={{ fontSize: meta, fontWeight: "600",
          color: risk ? tone.red : decision ? tone.amber : tone.muted }}>{label}</Ink>}
        {label && <Ink muted>·</Ink> }
        <Ink muted style={{ fontSize: meta, lineHeight: 20, flexShrink: 1 }}>{source}</Ink>
        {priority && <SymbolLabel spec={priority} />}
        {!urgent && (event || item.status !== "todo") &&
          <Ink lines={1} style={{ fontSize: meta, flexShrink: 1, fontWeight: "500",
            color: status === "Merged" ? tint(spec.tone, c) : tone.muted }}>{status}</Ink>}
      </View>
    </View>
  </Pressable>;
}
