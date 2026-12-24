import { Icon, TextInput } from "@getpaseo/plugin/client/ui";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { dispatchIcon } from "./artwork";
import { queues, type Ledger, type Queue } from "./board";
import { Button, fill, Ink, row, useUI } from "./ui";

type Props = {
  queue: Queue; counts: Ledger["counts"]; go: (queue: Queue) => void;
  capture: () => void; disabled: boolean;
};

const destinations = { inbox: "Inbox", todo: "ListTodo", activity: "History" } as const;

export function Navigation({ queue, counts, go, capture, disabled }: Props) {
  const { tone, meta, compact, gutter, split } = useUI();
  return <View style={{ ...row, paddingHorizontal: gutter, justifyContent: compact ? "space-between" : "flex-start",
    minHeight: compact ? 68 : 56, gap: compact ? 8 : 24, borderColor: tone.divider,
    borderTopWidth: compact ? 1 : 0, borderBottomWidth: !compact && !split ? 1 : 0 }}>
    {(["inbox", "todo", "activity"] as const).map(key => {
      const active = queue === key;
      const count = key === "activity" ? 0 : counts[key];
      const color = active ? tone.selectedInk : tone.muted;
      const title = queues[key];
      return <Pressable key={key} accessibilityRole="tab" accessibilityState={{ selected: active }}
        accessibilityLabel={count ? title + " " + count : title} onPress={() => go(key)}
        style={({ pressed }) => ({
          flexDirection: compact ? "column" : "row", alignItems: "center", justifyContent: "center",
          minHeight: 44, minWidth: 48, gap: compact ? 4 : 8, opacity: pressed ? 0.65 : 1,
        })}>
        <Icon name={destinations[key]} size={compact ? 20 : 18} color={active && compact ? tone.accent : color} />
        <Ink style={{ color, fontSize: compact ? meta : 15, fontWeight: active ? "600" : "500" }}>{title}</Ink>
        {!compact && count > 0 && <Ink style={{ fontSize: meta, color, fontWeight: "600", textAlign: "center",
          backgroundColor: tone.field, minWidth: 20, paddingHorizontal: 4, lineHeight: 20, borderRadius: 6 }}>{count}</Ink>}
      </Pressable>;
    })}
    {compact && <Button primary icon="Plus" label="Add task" iconOnly disabled={disabled} onPress={capture} />}
  </View>;
}

export function Header({ search, setSearch, capture, disabled }: Pick<Props, "capture" | "disabled"> & {
  search: string | null; setSearch: (value: string | null) => void;
}) {
  const { tone, compact, gutter } = useUI();
  return <View style={{ ...row, paddingHorizontal: gutter, height: compact ? 60 : 64, gap: 12 }}>
    {(!compact || search === null) && <View style={{ ...row, gap: 8, flex: 1 }}>
      <Icon icon={dispatchIcon} size={32} color={tone.accent} />
      <Ink style={{ fontWeight: "600", letterSpacing: -0.8, fontSize: compact ? 22 : 24 }}>Dispatch</Ink>
    </View>}
    {compact && search === null ? <Button label="Search all queues" icon="Search" iconOnly onPress={() => setSearch("")} />
      : <Search search={search} setSearch={setSearch} />}
    {!compact && <Button label="Add task" icon="Plus" outlined disabled={disabled} onPress={capture} />}
  </View>;
}

function Search({ search, setSearch }: {
  search: string | null; setSearch: (value: string | null) => void;
}) {
  const { c, tone, sm, compact: phone } = useUI();
  const [focused, focus] = useState(false);
  return <View style={{ ...row, flex: 1, minWidth: 0, maxWidth: search === null ? 224 : 560, borderRadius: 8, borderWidth: 1,
    paddingLeft: 12, paddingRight: 4, gap: 8, height: phone ? 44 : 36,
    borderColor: focused && search !== null ? tone.primary : tone.outline, backgroundColor: tone.paper }}>
    {search === null ? <Pressable accessibilityRole="button" accessibilityLabel="Search all queues"
      style={{ ...row, ...fill, alignSelf: "stretch", paddingRight: 10 }}
      onPress={() => setSearch("")}>
      <Icon name="Search" color={tone.muted} size={16} />
      <Ink muted style={{ ...fill, marginLeft: 8 }}>Search Dispatch</Ink>
      {!phone && <View style={{ borderWidth: 1, borderColor: tone.outline, borderRadius: 5, paddingHorizontal: 6 }}>
        <Ink muted>/</Ink>
      </View>}
    </Pressable> : <>
      <Icon name="Search" color={tone.muted} size={16} />
      <TextInput autoFocus accessibilityLabel="Search all queues" autoCorrect={false} autoCapitalize="none"
        onFocus={() => focus(true)} onBlur={() => focus(false)} onChangeText={setSearch} value={search}
        placeholder="Search Dispatch" placeholderTextColor={tone.muted}
        style={{ ...fill, padding: 0, color: c.foreground, fontSize: phone ? 16 : sm }}
        onKeyPress={({ nativeEvent }) => { if (nativeEvent.key === "Escape") setSearch(null); }} />
      <Button iconOnly icon="X" label="Close search" onPress={() => { focus(false); setSearch(null); }} />
    </>}
  </View>;
}
