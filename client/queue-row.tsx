import { useState } from "react";
import { Pressable, View } from "react-native";
import { age, type Entry } from "./board";
import { activity, location, recommendation, subject } from "./brief";
import { MarkIcon, SymbolIcon, SymbolLabel } from "./marks";
import { priorities, rowSymbol, stateSymbol, symbols, tint } from "./symbols";
import { fill, Ink, row, useUI } from "./ui";

type Props = {
  entry: Entry; project: string; selected: boolean; first: boolean; last: boolean;
  pending: boolean; open: () => void;
};

export function QueueRow({ entry: { item, event }, project, first, last, selected, pending, open }: Props) {
  const { c, tone, sm, base, meta, phone } = useUI();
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
  const top = first ? 20 : 5;
  const bottom = last ? 20 : 5;
  const ink = selected ? tone.selectedInk : c.foreground;
  return <Pressable accessibilityRole="button" accessibilityState={{ selected, disabled: pending }}
    accessibilityLabel={[status, source, item.category, priority?.label, title, summary, elapsed].filter(Boolean).join(", ")}
    disabled={pending} onPress={open} onFocus={() => setFocus(true)} onBlur={() => setFocus(false)}
    onHoverIn={() => setHover(true)} onHoverOut={() => setHover(false)}
    style={({ pressed }) => ({
      flexDirection: "row", gap: 12, marginHorizontal: 14, marginBottom: 3, paddingHorizontal: 14,
      paddingVertical: urgent && !phone ? 16 : 13, borderTopLeftRadius: top, borderTopRightRadius: top,
      borderBottomLeftRadius: bottom, borderBottomRightRadius: bottom,
      borderWidth: 1, borderColor: focus && !selected ? tone.primary : "transparent",
      backgroundColor: pressed || selected ? tone.selected : hover ? tone.field : tone.paper,
      opacity: pending && selected ? 0.65 : 1,
    })}>
    <View style={{ alignItems: "center", justifyContent: "center",
      width: urgent ? 34 : 26, height: risk ? 34 : 24, borderRadius: 11,
      backgroundColor: risk ? tone.danger : "transparent" }}>
      {mark && !event && item.status === "todo" ? <MarkIcon mark={mark} size={20} />
        : <SymbolIcon spec={spec} size={urgent ? 22 : 18} />}
    </View>
    <View style={{ ...fill, gap: urgent ? 6 : 4 }}>
      <View style={{ ...row, alignItems: "flex-start", gap: 8 }}>
        <Ink style={{ ...fill, color: ink, fontWeight: "600", fontSize: urgent ? Math.max(17, base + 1) : base,
          lineHeight: Math.max(21, base + 5) }}>{title}</Ink>
        <Ink muted style={{ fontSize: meta, paddingTop: 2 }}>{elapsed}</Ink>
      </View>
      {!!summary && summary !== item.title &&
        <Ink lines={3} style={{ fontSize: sm, lineHeight: sm + 6 }}>{summary}</Ink>}
      <View style={{ ...row, flexWrap: "wrap", columnGap: 9, rowGap: 5 }}>
        {label && <Ink style={{ fontSize: meta, fontWeight: "600",
          color: risk ? tone.red : decision ? tone.amber : tone.muted }}>{label}</Ink>}
        <Ink muted style={{ fontSize: meta, flexShrink: 1 }}>{source}</Ink>
        {priority && <SymbolLabel spec={priority} />}
        {!urgent && (event || item.status !== "todo") &&
          <Ink lines={1} style={{ fontSize: meta, flexShrink: 1, fontWeight: "500",
            color: status === "Merged" ? tint(spec.tone, c) : tone.muted }}>{status}</Ink>}
      </View>
    </View>
  </Pressable>;
}
