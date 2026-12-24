import { FlatList, ScrollView } from "@getpaseo/plugin/client/ui";
import { useEffect, useRef, useState } from "react";
import { Pressable, View, type FlatList as NativeList } from "react-native";
import type { Board, Item } from "../shared/dispatch";
import { age, holder, labels, queues, type Entry, type Ledger, type Queue } from "./board";
import { Horizon, PatchAlert, Rail } from "./rail";
import { Button, Field, Ink, fill, row, useUI } from "./ui";

type Props = {
  board: Board; view: Ledger; queue: Queue; project: string | null; selected?: string;
  search: string | null; setSearch: (value: string | null) => void;
  filter: (id: string | null) => void; go: (queue: Queue) => void;
  open: (item: Item) => void; capture: () => void; addProject: () => void;
  refresh: () => void; refreshing: boolean; disabled: boolean; pending: boolean;
};

const empty: Record<Queue, string> = {
  inbox: "Nothing waiting for you.", todo: "No tasks yet.", working: "No assigned work.",
  watching: "Nothing on watch.", done: "Nothing handled yet.", activity: "No activity yet.",
};

export function List({ board, view, queue, project, selected, search, setSearch, filter, go,
  open, capture, addProject, refresh, refreshing, disabled, pending }: Props) {
  const { c, meta, phone } = useUI();
  const { live, done, counts, names } = view;
  const [more, setMore] = useState(false);
  const list = useRef<NativeList<Entry | "horizon">>(null);
  const searching = !!search?.trim();
  const inbox = queue === "inbox" && !searching;
  const rows: (Entry | "horizon")[] = [...live, "horizon", ...done];
  const main = ["inbox", "todo", "activity"] as const;
  const extra = ["working", "watching", "done"] as const;
  const patch = board.patch;
  const issue = patch.stale || !!patch.error || !patch.lastRun;
  useEffect(() => { list.current?.scrollToOffset({ offset: 0, animated: false }); }, [queue, project, search]);
  useEffect(() => {
    if (!selected) return;
    const index = rows.findIndex(entry => entry !== "horizon" && entry.item.id === selected);
    if (index > 0) list.current?.scrollToIndex({ index, viewPosition: 0.5, animated: false });
  }, [selected]);
  function change(next: Queue) { setMore(false); go(next); }
  return <View style={fill}>
    <View style={{ ...row, minHeight: 48, paddingHorizontal: 8, borderBottomWidth: 1, borderColor: c.border }}>
      {search !== null ? <>
        <View style={fill}><Field autoFocus accessibilityLabel="Search all queues" placeholder="Search all queues"
          autoCorrect={false} autoCapitalize="none" value={search} onChangeText={setSearch}
          onKeyPress={({ nativeEvent }) => { if (nativeEvent.key === "Escape") setSearch(null); }} /></View>
        <Button label="Close search" icon="X" iconOnly onPress={() => setSearch(null)} />
      </> : <>
        <ScrollView horizontal style={fill} showsHorizontalScrollIndicator={false} contentContainerStyle={{ ...row }}>
          {main.map(key => <Button key={key} label={key === "todo" && counts.todo ? `Tasks ${counts.todo}` : queues[key]} selected={key === queue}
            onPress={() => change(key)} />)}
          <Button label="More queues" icon={more ? "ChevronUp" : "ChevronDown"} iconOnly
            selected={more || extra.some(key => key === queue)} onPress={() => setMore(!more)} />
        </ScrollView>
        <Button label="Search all queues" icon="Search" iconOnly onPress={() => { setMore(false); setSearch(""); }} />
        <Button label="Add task" icon="Plus" iconOnly disabled={disabled} onPress={capture} />
      </>}
    </View>
    {more && <View style={{ ...row, paddingHorizontal: 8, flexWrap: "wrap" }}>
      {extra.map(key => <Button key={key} small label={`${queues[key]} ${counts[key]}`} selected={key === queue}
        onPress={() => change(key)} />)}
    </View>}
    <View style={{ ...row, minHeight: phone ? 48 : 44, paddingHorizontal: 10, gap: 8,
      borderBottomWidth: 1, borderColor: c.border }}>
      <Rail />
      <ScrollView horizontal style={fill} showsHorizontalScrollIndicator={false} contentContainerStyle={{ ...row, gap: 2 }}>
        <Button label="All" small selected={project === null} onPress={() => filter(null)} />
        {board.projects.map(p => <Button key={p.id} small selected={project === p.id}
          label={p.name + (view.decisions.has(p.id) ? `  ${view.decisions.get(p.id)}` : "")}
          onPress={() => filter(p.id)} />)}
      </ScrollView>
      <Button iconOnly icon="FolderPlus" label="Add project" disabled={disabled} onPress={addProject} />
    </View>
    <FlatList ref={list} style={fill} data={rows} keyboardShouldPersistTaps="handled"
      keyExtractor={(entry, index) => entry === "horizon" ? "horizon" :
        entry.event ? `event-${index}-${entry.item.id}` : "item-" + entry.item.id}
      onScrollToIndexFailed={info => list.current?.scrollToOffset({
        offset: info.averageItemLength * info.index, animated: false,
      })}
      ListHeaderComponent={<>
        {inbox && <PatchAlert patch={patch} />}
        <View style={{ ...row, gap: 8, paddingHorizontal: 16, minHeight: 36 }}>
          <Ink style={{ fontWeight: "600" }}>{searching ? "Results" : inbox && counts.decision ? "Decisions" : queues[queue]}</Ink>
          <Ink muted>{searching ? live.length + done.length : inbox && counts.decision ? counts.decision : counts[queue]}</Ink>
          {inbox && counts.decision > 0 && <Ink muted style={{ flex: 1, textAlign: "right", fontSize: meta }}>{counts.inbox - counts.decision} in inbox</Ink>}
        </View>
        {!live.length && !(done.length && (searching || queue === "done")) && !(issue && inbox) &&
          <View style={{ paddingHorizontal: 16, paddingVertical: 12, alignItems: "flex-start", gap: 8 }}>
            <Ink muted>{searching ? "No matches." : empty[queue]}</Ink>
            {searching ? <Button label="Clear search" outlined onPress={() => setSearch(null)} />
              : queue === "todo" || inbox ? <Button label="Add task" outlined icon="Plus" disabled={disabled} onPress={capture} /> : null}
          </View>}
      </>}
      renderItem={({ item: entry }) => entry === "horizon" ? <>
        {inbox && (counts.working > 0 || counts.watching > 0) && <View style={{ ...row, paddingHorizontal: 8 }}>
          <Button label={`Working ${counts.working}`} icon="Bot" small onPress={() => change("working")} />
          <Button label={`Watching ${counts.watching}`} icon="Clock" small onPress={() => change("watching")} />
        </View>}
        {inbox && <Horizon patch={patch} refresh={refresh} busy={refreshing || pending} />}
        {done.length > 0 && queue !== "done" && <View style={{ ...row, paddingHorizontal: 8 }}>
          <Button label={`Handled ${done.length}`} small icon="CheckCheck" onPress={() => change("done")} />
        </View>}
      </> : <Line entry={entry} project={names.get(entry.item.projectId) ?? entry.item.projectId}
        selected={entry.item.id === selected} pending={pending} open={() => open(entry.item)} />}
    />
  </View>;
}

function Line({ entry: { item, event }, project, selected, pending, open }: {
  entry: Entry; project: string; selected: boolean; pending: boolean; open: () => void;
}) {
  const { phone, c, sm, base, meta } = useUI();
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  const decision = !event && item.status === "decision";
  const done = !event && item.status === "done";
  const info = event ? [event.actor, item.title] : [project, item.ref, decision ? holder(item) : item.owner];
  const time = event?.at ?? item.updatedAt;
  return <Pressable accessibilityRole="button" accessibilityState={{ selected, disabled: pending }}
    accessibilityLabel={[labels[item.status], holder(item), project, item.title, event?.text, age(time)].filter(Boolean).join(", ")}
    disabled={pending} onPress={open} onFocus={() => setFocus(true)} onBlur={() => setFocus(false)}
    onHoverIn={() => setHover(true)} onHoverOut={() => setHover(false)}
    style={({ pressed }) => ({ ...row, gap: 8, paddingHorizontal: 8, paddingVertical: done ? 4 : 8,
      minHeight: decision ? phone ? 126 : 88 : done ? phone ? 44 : 36 : 54,
      borderWidth: 2, borderColor: focus ? c.foreground : "transparent", opacity: pending && selected ? 0.6 : 1,
      backgroundColor: selected || pressed ? c.surface2 : hover ? c.surface1 : c.surface0 })}>
    <Rail item={item} selected={selected} />
    <View style={{ ...fill, gap: 4 }}>
      <Ink lines={decision || event || item.status === "inbox" ? 2 : 1} muted={done && !selected}
        style={{ fontSize: phone ? base : sm, fontWeight: done ? "400" : decision || item.status === "inbox" ? "600" : "500" }}>
        {event?.text ?? item.title}
      </Ink>
      {decision && <Ink lines={2}>{item.question || item.summary}</Ink>}
      {!done && <Ink lines={1} muted={!selected} style={{ fontSize: meta }}>{info.filter(Boolean).join("  ·  ")}</Ink>}
    </View>
    <Ink muted={!selected} style={{ fontSize: meta }}>{age(time)}</Ink>
  </Pressable>;
}
