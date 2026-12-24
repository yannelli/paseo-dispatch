import { FlatList, Icon } from "@getpaseo/plugin/client/ui";
import { useEffect, useMemo, useRef } from "react";
import { Pressable, View, type FlatList as NativeList } from "react-native";
import type { Board, Item } from "../shared/dispatch";
import { queues, type Entry, type Ledger, type Queue } from "./board";
import { statuses } from "./symbols";
import { grouping } from "./groups";
import { PatchAlert, PatchStatus } from "./patch-status";
import { QueueRow } from "./queue-row";
import { Button, Ink, fill, row, useUI } from "./ui";

type Props = {
  entries: Entry[]; board: Board; view: Ledger; queue: Queue; project: string | null; selected?: string;
  search: string | null; clearSearch: () => void; split: boolean;
  go: (queue: Queue) => void;
  open: (item: Item) => void;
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
  const { tone, gutter } = useUI();
  return <View style={{ marginTop: 16, marginHorizontal: gutter, borderTopWidth: 1, borderColor: tone.divider }}>
    {extra.map(key => !counts[key] ? null :
      <Pressable key={key} accessibilityRole="button" accessibilityLabel={`${queues[key]} ${counts[key]}`}
        onPress={() => go(key)} style={({ pressed }) => ({
          ...row, gap: 12, minHeight: 52,
          backgroundColor: pressed ? tone.selected : "transparent",
        })}>
        <Icon name={statuses[key].name} size={20} color={tone.copy} />
        <Ink style={{ flex: 1, color: tone.copy, fontSize: 15 }}>{queues[key]}</Ink>
        <Ink muted>{counts[key]}</Ink>
        <Icon name="ChevronRight" size={16} color={tone.muted} />
      </Pressable>)}
  </View>;
}

function Section({ label, first, count }: { label: string; first: boolean; count?: number }) {
  const { gutter } = useUI();
  return <View style={{ ...row, gap: 8, paddingHorizontal: gutter, paddingTop: first ? 24 : 20, paddingBottom: 4 }}>
    <Ink heading={first ? 1 : 2} style={{ fontSize: 20, lineHeight: 28, letterSpacing: -0.5, fontWeight: "600" }}>{label}</Ink>
    {count !== undefined && <Ink muted>{count}</Ink>}
  </View>;
}

export function List({ board, view, queue, project, selected, entries, search, clearSearch, split, go,
  open, refresh, refreshing, disabled, pending }: Props) {
  const { counts, names } = view;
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
  return <View style={fill}>
    <FlatList ref={list} style={fill} data={entries} keyboardShouldPersistTaps="handled"
      keyExtractor={({ item, event }, index) => event ? `event-${index}-${item.id}` : item.id}
      onScrollToIndexFailed={info => list.current?.scrollToOffset({
        offset: info.averageItemLength * info.index, animated: false,
      })}
      ListHeaderComponent={inbox ? <PatchAlert patch={patch} /> : null}
      ListEmptyComponent={split ? <Section first label={searching ? "Results" : queues[queue]} />
        : issue && inbox ? null : <EmptyQueue split={false} queue={queue} searching={searching} clearSearch={clearSearch} />}
      renderItem={({ item: entry, index }) => <>
        {groups[index].heading && <Section first={index === 0} label={groups[index].heading!} count={groups[index].count} />}
        <QueueRow last={groups[index].last} entry={entry} project={names.get(entry.item.projectId) ?? entry.item.projectId}
          selected={entry.item.id === selected} pending={pending} open={() => open(entry.item)} />
      </>}
      ListFooterComponent={inbox ? <QueueLinks counts={counts} go={go} /> : null}
    />
    {inbox && <PatchStatus patch={patch} refresh={refresh} busy={refreshing || pending} />}
  </View>;
}
