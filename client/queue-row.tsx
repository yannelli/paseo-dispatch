import { Icon } from "@getpaseo/plugin/client/ui";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { age, holder, labels, type Entry } from "./board";
import { activity, location, recommendation, subject } from "./brief";
import { fill, Ink, row, useUI } from "./ui";

type Props = {
  entry: Entry;
  project: string;
  selected: boolean;
  pending: boolean;
  open: () => void;
};

export function QueueRow({ entry: { item, event }, project, selected, pending, open }: Props) {
  const { c, phone, sm, base, meta } = useUI();
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  const decision = !event && item.status === "decision";
  const review = !event && item.status === "inbox";
  const urgent = decision || review;
  const title = subject(item.title);
  const source = location(item, project);
  const elapsed = age(event?.at ?? item.updatedAt);
  const outcome = event ? activity(event) : null;
  const advice = review && item.review ? recommendation(item.summary) : null;
  const question = decision ? item.question || item.summary : null;
  const status = outcome ?? (decision || item.status === "working" ? holder(item) : labels[item.status]);
  const tint = decision ? c.statusWarning : outcome === "Merged" ? c.statusSuccess : c.foregroundMuted;
  const icon = outcome === "Merged" ? "GitMerge" : outcome === "Closed" ? "CircleX"
    : decision ? item.reason === "risk" ? "AlertTriangle" : "CircleHelp"
    : item.kind === "pr" ? "GitPullRequest" : item.kind === "issue" ? "CircleDot"
    : item.kind === "discussion" ? "MessagesSquare" : item.status === "working" ? "Bot" : "ListTodo";

  return <Pressable accessibilityRole="button" accessibilityState={{ selected, disabled: pending }}
    accessibilityLabel={[status, source, title, question, advice, elapsed].filter(Boolean).join(", ")}
    disabled={pending} onPress={open} onFocus={() => setFocus(true)} onBlur={() => setFocus(false)}
    onHoverIn={() => setHover(true)} onHoverOut={() => setHover(false)}
    style={({ pressed }) => ({
      marginHorizontal: urgent ? 14 : 0, marginBottom: urgent ? 10 : 0, paddingHorizontal: urgent ? 14 : 16,
      paddingVertical: urgent ? 15 : 13, borderRadius: urgent ? 12 : 0,
      borderWidth: focus || urgent ? 1 : 0, borderBottomWidth: 1,
      borderColor: focus ? c.foreground : urgent && selected ? c.foregroundMuted : c.border,
      backgroundColor: selected || pressed ? c.surface2 : hover || urgent ? c.surface1 : c.surface0,
      opacity: pending && selected ? 0.6 : 1, gap: urgent ? 9 : 6,
    })}>
    {urgent ? <>
      <View style={{ ...row, gap: 7 }}>
        <Icon name={icon} size={16} color={decision ? tint : c.foreground} />
        <Ink style={{ ...fill, fontSize: meta, fontWeight: "500" }}>
          {decision ? `${status} · ${source}` : source}
        </Ink>
        <Ink muted style={{ fontSize: meta }}>{elapsed}</Ink>
      </View>
      <View style={{ ...row, gap: 8 }}>
        <Ink style={{ ...fill, fontSize: Math.max(17, base + 1), fontWeight: "600" }}>{title}</Ink>
        {phone && <Icon name="ChevronRight" color={c.foregroundMuted} size={16} />}
      </View>
      {!!question && question !== item.title && <Ink lines={3} style={{ fontSize: sm }}>{question}</Ink>}
      {!!advice && <Ink style={{ color: c.foreground, fontSize: sm }}>{advice}</Ink>}
    </> : <View style={{ ...row, gap: 11, alignItems: "flex-start" }}>
      <View style={{ paddingTop: 2 }}><Icon name={icon} size={16} color={tint} /></View>
      <View style={{ ...fill, gap: 5 }}>
        <Ink style={{ fontSize: Math.max(phone ? base : sm, 15), fontWeight: "600" }}>{title}</Ink>
        <View style={{ ...row, flexWrap: "wrap", columnGap: 9, rowGap: 4, justifyContent: "space-between" }}>
          <Ink muted style={{ fontSize: meta, flexShrink: 1 }}>{source}</Ink>
          {!!status && <Ink lines={1} style={{ color: tint, fontWeight: "500", fontSize: meta, flexShrink: 1 }}>{status}</Ink>}
        </View>
      </View>
      <Ink muted style={{ fontSize: meta }}>{elapsed}</Ink>
    </View>}
  </Pressable>;
}
