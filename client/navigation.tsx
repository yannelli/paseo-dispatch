import { Icon, TextInput } from "@getpaseo/plugin/client/ui";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { queues, type Ledger, type Queue } from "./board";
import { Button, fill, Ink, row, useUI } from "./ui";

type Props = {
  queue: Queue; counts: Ledger["counts"]; go: (queue: Queue) => void;
  capture: () => void; disabled: boolean; compact: boolean;
};

const destinations = { inbox: "Inbox", todo: "ListTodo", activity: "History" } as const;

export function Navigation({ queue, counts, go, capture, disabled, compact: phone }: Props) {
  const { tone, sm, meta } = useUI();
  return <View style={{ ...row, gap: phone ? 2 : 6, paddingHorizontal: phone ? 10 : 0,
    backgroundColor: tone.canvas, paddingVertical: phone ? 8 : 0 }}>
    {(["inbox", "todo", "activity"] as const).map(key => {
      const active = queue === key;
      const count = key === "activity" ? 0 : counts[key];
      const color = active ? tone.selectedInk : tone.muted;
      const title = queues[key];
      return <Pressable key={key} accessibilityRole="tab" accessibilityState={{ selected: active }}
        accessibilityLabel={count ? title + " " + count : title} onPress={() => go(key)}
        style={({ pressed }) => ({
          ...(!phone && row), flex: phone ? 1 : undefined, alignItems: "center", justifyContent: "center",
          minHeight: 44, paddingHorizontal: phone ? 0 : 14, gap: phone ? 3 : 8, borderRadius: 26,
          backgroundColor: !phone && active ? tone.selected : pressed ? tone.field : "transparent",
        })}>
        <View style={{ ...row, justifyContent: "center", minWidth: phone ? 64 : 20, minHeight: phone ? 32 : 20,
          borderRadius: 22, backgroundColor: phone && active ? tone.selected : "transparent" }}>
          <Icon name={destinations[key]} size={phone ? 21 : 19} color={color} />
          {phone && count > 0 && <View style={{ position: "absolute", right: 3, top: 0, borderRadius: 12,
            paddingHorizontal: 4, minWidth: 17, backgroundColor: tone.primary }}>
            <Ink style={{ textAlign: "center", color: tone.onPrimary, fontSize: 12, fontWeight: "600" }}>{count}</Ink>
          </View>}
        </View>
        <Ink style={{ color, fontSize: phone ? meta : sm, fontWeight: active ? "600" : "500" }}>{title}</Ink>
        {!phone && count > 0 && <Ink style={{ fontSize: meta, color, fontWeight: "600" }}>{count}</Ink>}
      </Pressable>;
    })}
    {phone && <View style={{ marginHorizontal: 6 }}>
      <Button primary icon="Plus" label="Add task" iconOnly disabled={disabled} onPress={capture} />
    </View>}
  </View>;
}

export function Search({ search, setSearch }: {
  search: string | null; setSearch: (value: string | null) => void;
}) {
  const { c, tone, sm, phone } = useUI();
  const [focused, focus] = useState(false);
  return <View style={{ ...row, flex: 1, minWidth: 0, maxWidth: 680, marginLeft: "auto", borderRadius: 28, borderWidth: 1,
    paddingLeft: 16, paddingRight: 4, gap: 12, height: phone ? 48 : 44,
    borderColor: focused && search !== null ? tone.primary : "transparent", backgroundColor: search !== null ? tone.paper : tone.field }}>
    {search === null ? <Pressable accessibilityRole="button" accessibilityLabel="Search all queues"
      style={{ ...row, ...fill, alignSelf: "stretch", paddingRight: 10 }}
      onPress={() => setSearch("")}>
      <Icon name="Search" color={tone.muted} size={20} />
      <Ink muted style={{ ...fill, marginLeft: 12 }}>Search Dispatch</Ink>
      {!phone && <View style={{ borderWidth: 1, borderColor: tone.outline, borderRadius: 5, paddingHorizontal: 6 }}>
        <Ink muted>/</Ink>
      </View>}
    </Pressable> : <>
      <Icon name="Search" color={tone.muted} size={20} />
      <TextInput autoFocus accessibilityLabel="Search all queues" autoCorrect={false} autoCapitalize="none"
        onFocus={() => focus(true)} onBlur={() => focus(false)} onChangeText={setSearch} value={search}
        placeholder="Search Dispatch" placeholderTextColor={tone.muted}
        style={{ ...fill, padding: 0, color: c.foreground, fontSize: phone ? 16 : sm }}
        onKeyPress={({ nativeEvent }) => { if (nativeEvent.key === "Escape") setSearch(null); }} />
      <Button iconOnly icon="X" label="Close search" onPress={() => { focus(false); setSearch(null); }} />
    </>}
  </View>;
}
