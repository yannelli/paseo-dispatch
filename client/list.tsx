import { FlatList, Icon, ScrollView } from "@getpaseo/plugin/client/ui";
import { useEffect, useRef, useState } from "react";
import { Pressable, View, type FlatList as NativeList } from "react-native";
import type { Board, Item } from "../shared/dispatch";
import { queues, type Entry, type Ledger, type Queue } from "./board";
import { ProjectMark, SymbolIcon } from "./marks";
import { statuses } from "./symbols";
import { period } from "./brief";
import { PatchAlert, PatchStatus } from "./patch-status";
import { QueueRow } from "./queue-row";
import { Button, Field, Ink, fill, row, useUI } from "./ui";

type Props = {
  entries: Entry[]; board: Board; view: Ledger; queue: Queue; project: string | null; selected?: string;
  search: string | null; setSearch: (value: string | null) => void;
  filter: (id: string | null) => void; go: (queue: Queue) => void;
  open: (item: Item) => void; capture: () => void; addProject: () => void; editIcons: () => void;
  refresh: () => void; refreshing: boolean; disabled: boolean; pending: boolean;
};

const empty: Record<Queue, string> = {
  inbox: "No reviews or decisions.", todo: "No tasks yet.", working: "No assigned work.",
  watching: "Nothing on watch.", done: "Nothing handled yet.", activity: "No activity yet.",
};
const main = ["inbox", "todo", "activity"] as const;
const extra = ["working", "watching", "done"] as const;

function QueueLinks({ counts, go }: { counts: Ledger["counts"]; go: Props["go"] }) {
  const { c, base } = useUI();
  return <View style={{ marginTop: 8, marginHorizontal: 16 }}>
    {extra.map(key => !counts[key] ? null :
      <Pressable key={key} accessibilityRole="button" accessibilityLabel={`${queues[key]} ${counts[key]}`}
        onPress={() => go(key)} style={({ pressed }) => ({
          ...row, gap: 10, minHeight: 52, borderBottomWidth: 1, borderColor: c.border,
          backgroundColor: pressed ? c.surface2 : "transparent",
        })}>
        <SymbolIcon spec={statuses[key]} size={17} />
        <Ink style={{ flex: 1, fontSize: base }}>{queues[key]}</Ink>
        <Ink muted style={{ fontSize: base }}>{counts[key]}</Ink>
        <Icon name="ChevronRight" size={16} color={c.foregroundMuted} />
      </Pressable>)}
  </View>;
}

function Section({ label, date, first }: { label: string; date?: boolean; first?: boolean }) {
  const { c, base } = useUI();
  return <View style={{
    paddingHorizontal: 16, paddingTop: date ? 12 : 18, paddingBottom: 10,
    backgroundColor: date ? c.surface1 : c.surface0,
  }}>
    <Ink heading={first ? 1 : 2} style={{ fontSize: date && !first ? 14 : Math.max(18, base + 2), fontWeight: "600" }}>{label}</Ink>
  </View>;
}

export function List({ board, view, queue, project, selected, entries, search, setSearch, filter, go,
  open, capture, addProject, editIcons, refresh, refreshing, disabled, pending }: Props) {
  const { c, phone } = useUI();
  const { counts, names } = view;
  const [more, setMore] = useState(false);
  const list = useRef<NativeList<Entry>>(null);
  const searching = !!search?.trim();
  const inbox = queue === "inbox" && !searching;
  const patch = board.patch;
  const issue = patch.stale || !!patch.error || !patch.lastRun;
  useEffect(() => { list.current?.scrollToOffset({ offset: 0, animated: false }); }, [queue, project, search]);
  useEffect(() => {
    if (!selected) return;
    const index = entries.findIndex(entry => entry.item.id === selected);
    if (index > 0) list.current?.scrollToIndex({ index, viewPosition: 0.5, animated: false });
  }, [selected]);
  function change(next: Queue) { setMore(false); go(next); }
  function heading(entry: Entry, index: number) {
    const previous = entries[index - 1];
    if (entry.event) {
      const label = period(entry.event.at);
      return previous?.event && period(previous.event.at) === label ? null : <Section date first={index === 0} label={label} />;
    }
    if (inbox) {
      if (previous?.item.status === entry.item.status) return null;
      return <Section first={index === 0} label={entry.item.status === "decision"
        ? `${counts.decision} decision${counts.decision === 1 ? "" : "s"}`
        : `${counts.inbox - counts.decision} to review`} />;
    }
    if (index === 0) return <Section first label={searching ? "Results" : queues[queue]} />;
    if (searching && entry.item.status === "done" && previous.item.status !== "done") {
      return <Section label="Handled" />;
    }
  }
  return <View style={fill}>
    <View style={{ ...row, minHeight: 48, paddingHorizontal: 8, borderBottomWidth: 1, borderColor: c.border }}>
      {search !== null ? <>
        <View style={fill}><Field autoFocus accessibilityLabel="Search all queues" placeholder="Search all queues"
          autoCorrect={false} autoCapitalize="none" value={search} onChangeText={setSearch}
          onKeyPress={({ nativeEvent }) => { if (nativeEvent.key === "Escape") setSearch(null); }} /></View>
        <Button label="Close search" icon="X" iconOnly onPress={() => setSearch(null)} />
      </> : <>
        <ScrollView horizontal style={fill} showsHorizontalScrollIndicator={false} contentContainerStyle={{ ...row }}>
          {main.map(key => <Button tab key={key} label={key === "todo" && counts.todo ? `Tasks ${counts.todo}` : queues[key]} selected={key === queue}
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
    <View style={{ ...row, minHeight: phone ? 52 : 46, paddingHorizontal: 8, gap: 8, backgroundColor: c.surface1,
      borderBottomWidth: 1, borderColor: c.border }}>
      <ScrollView horizontal style={fill} showsHorizontalScrollIndicator={false} contentContainerStyle={{ ...row, gap: 2 }}>
        <Button label="All" selected={project === null} onPress={() => filter(null)} />
        {board.projects.map(p => <Button key={p.id} leading={<ProjectMark project={p} />} selected={project === p.id}
          label={p.name + (view.decisions.has(p.id) ? `  ${view.decisions.get(p.id)}` : "")}
          onPress={() => filter(p.id)} />)}
      </ScrollView>
      <Button iconOnly icon="Palette" label="Project icons" disabled={disabled || !board.projects.length} onPress={editIcons} />
      <Button iconOnly icon="FolderPlus" label="Add project" disabled={disabled} onPress={addProject} />
    </View>
    <FlatList ref={list} style={fill} data={entries} keyboardShouldPersistTaps="handled"
      keyExtractor={({ item, event }, index) => event ? `event-${index}-${item.id}` : item.id}
      onScrollToIndexFailed={info => list.current?.scrollToOffset({
        offset: info.averageItemLength * info.index, animated: false,
      })}
      ListHeaderComponent={inbox ? <PatchAlert patch={patch} /> : null}
      ListEmptyComponent={issue && inbox ? null :
        <View style={{ padding: 20, alignItems: "flex-start", gap: 12 }}>
          <Ink heading={1} style={{ fontSize: 18, fontWeight: "600" }}>{searching ? "No matches." : empty[queue]}</Ink>
          {searching ? <Button label="Clear search" outlined onPress={() => setSearch(null)} />
            : queue === "todo" || inbox ? <Button label="Add task" outlined icon="Plus" disabled={disabled} onPress={capture} /> : null}
        </View>}
      renderItem={({ item: entry, index }) => <>
        {heading(entry, index)}
        <QueueRow entry={entry} project={names.get(entry.item.projectId) ?? entry.item.projectId}
          selected={entry.item.id === selected} pending={pending} open={() => open(entry.item)} />
      </>}
      ListFooterComponent={inbox ? <>
        <QueueLinks counts={counts} go={change} />
        <PatchStatus patch={patch} refresh={refresh} busy={refreshing || pending} />
      </> : null}
    />
  </View>;
}
