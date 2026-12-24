import { FlatList, Icon, ScrollView } from "@getpaseo/plugin/client/ui";
import { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, View, type FlatList as NativeList } from "react-native";
import type { Board, Item } from "../shared/dispatch";
import { queues, type Entry, type Ledger, type Queue } from "./board";
import { ProjectMark, SymbolIcon } from "./marks";
import { statuses } from "./symbols";
import { grouping } from "./groups";
import { PatchAlert, PatchStatus } from "./patch-status";
import { QueueRow } from "./queue-row";
import { Button, Ink, fill, row, useUI } from "./ui";

type Props = {
  entries: Entry[]; board: Board; view: Ledger; queue: Queue; project: string | null; selected?: string;
  search: string | null; clearSearch: () => void; split: boolean;
  filter: (id: string | null) => void; go: (queue: Queue) => void;
  open: (item: Item) => void; addProject: () => void; editIcons: () => void;
  refresh: () => void; refreshing: boolean; disabled: boolean; pending: boolean;
};

const empty: Record<Queue, string> = {
  inbox: "No reviews or decisions.", todo: "No tasks yet.", working: "No assigned work.",
  watching: "Nothing on watch.", done: "Nothing handled yet.", activity: "No activity yet.",
};
export function EmptyQueue({ queue, searching, clearSearch, split }: Pick<Props, "queue" | "clearSearch" | "split"> & {
  searching: boolean;
}) {
  const { tone } = useUI();
  const icon = searching ? "Search" : queue === "inbox" ? "MailCheck" : queue === "activity" ? "History" : statuses[queue].name;
  return <View style={{ alignItems: "center", justifyContent: "center", padding: 32, gap: 18 }}>
    <View style={{ alignItems: "center", justifyContent: "center", backgroundColor: tone.selected,
      width: 80, height: 72, borderRadius: 28, transform: [{ rotate: "-6deg" }] }}>
      <Icon name={icon} size={36} color={tone.primary} />
    </View>
    <Ink heading={split ? 2 : 1} style={{ textAlign: "center", fontSize: 21, fontWeight: "600" }}>
      {searching ? "No matches." : empty[queue]}
    </Ink>
    {searching && <Button label="Clear search" tonal onPress={clearSearch} />}
  </View>;
}

const extra = ["working", "watching", "done"] as const;

function QueueLinks({ counts, go }: { counts: Ledger["counts"]; go: Props["go"] }) {
  const { tone, base, phone } = useUI();
  return <View style={{ marginTop: phone ? 14 : 18, marginHorizontal: 14, borderRadius: 20, gap: 2, overflow: "hidden" }}>
    {extra.map(key => !counts[key] ? null :
      <Pressable key={key} accessibilityRole="button" accessibilityLabel={`${queues[key]} ${counts[key]}`}
        onPress={() => go(key)} style={({ pressed }) => ({
          ...row, gap: 14, minHeight: 54, paddingHorizontal: 18,
          backgroundColor: pressed ? tone.selected : tone.paper,
        })}>
        <SymbolIcon spec={statuses[key]} size={20} />
        <Ink style={{ flex: 1, fontSize: base }}>{queues[key]}</Ink>
        <Ink muted style={{ fontSize: base }}>{counts[key]}</Ink>
        <Icon name="ChevronRight" size={16} color={tone.muted} />
      </Pressable>)}
  </View>;
}

function Section({ label, first }: { label: string; first: boolean }) {
  const { base, phone } = useUI();
  const paddingTop = (first ? 18 : 23) - (phone ? 4 : 0);
  return <View style={{ paddingHorizontal: 21, paddingTop, paddingBottom: phone ? 10 : 12 }}>
    <Ink heading={first ? 1 : 2} style={{ fontSize: Math.max(first ? 21 : 18, base + 3), fontWeight: "600" }}>{label}</Ink>
  </View>;
}

export function List({ board, view, queue, project, selected, entries, search, clearSearch, split, filter, go,
  open, addProject, editIcons, refresh, refreshing, disabled, pending }: Props) {
  const { tone, phone } = useUI();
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
  const groups = useMemo(() => grouping(entries, queue, searching, counts), [entries, queue, searching, counts]);
  useEffect(() => { setMore(false); }, [queue, project, searching]);
  return <View style={fill}>
    <View style={{ ...row, minHeight: phone ? 48 : 50, paddingHorizontal: 12, gap: 4 }}>
      <ScrollView horizontal style={fill} showsHorizontalScrollIndicator={false} contentContainerStyle={{ ...row, gap: 3 }}>
        <Button label="All" small leading={project === null && <Icon name="Check" color={tone.selectedInk} size={16} />}
          selected={project === null} onPress={() => filter(null)} />
        {board.projects.map(p => <Button key={p.id} leading={<ProjectMark project={p} />} selected={project === p.id}
          label={p.name + (view.decisions.has(p.id) ? `  ${view.decisions.get(p.id)}` : "")}
          small onPress={() => filter(p.id)} />)}
      </ScrollView>
      <Button iconOnly icon="SlidersHorizontal" label="Project settings" selected={more} onPress={() => setMore(!more)} />
    </View>
    {more && <View style={{ ...row, flexWrap: "wrap", gap: 4, marginHorizontal: 16, marginVertical: 4,
      backgroundColor: tone.paper, borderRadius: 16, padding: 6 }}>
      <Button icon="Palette" label="Project icons" disabled={disabled || !board.projects.length}
        onPress={() => { setMore(false); editIcons(); }} />
      <Button icon="FolderPlus" label="Add project" disabled={disabled} onPress={() => { setMore(false); addProject(); }} />
    </View>}
    <FlatList ref={list} style={fill} data={entries} keyboardShouldPersistTaps="handled"
      keyExtractor={({ item, event }, index) => event ? `event-${index}-${item.id}` : item.id}
      onScrollToIndexFailed={info => list.current?.scrollToOffset({
        offset: info.averageItemLength * info.index, animated: false,
      })}
      ListHeaderComponent={inbox ? <PatchAlert patch={patch} /> : null}
      ListEmptyComponent={split ? <Section first label={searching ? "Results" : queues[queue]} />
        : issue && inbox ? null : <EmptyQueue split={false} queue={queue} searching={searching} clearSearch={clearSearch} />}
      renderItem={({ item: entry, index }) => <>
        {groups[index].heading && <Section first={index === 0} label={groups[index].heading!} />}
        <QueueRow first={!!groups[index].heading} last={groups[index].last} entry={entry} project={names.get(entry.item.projectId) ?? entry.item.projectId}
          selected={entry.item.id === selected} pending={pending} open={() => open(entry.item)} />
      </>}
      ListFooterComponent={inbox ? <QueueLinks counts={counts} go={go} /> : null}
    />
    {inbox && <PatchStatus patch={patch} refresh={refresh} busy={refreshing || pending} />}
  </View>;
}
