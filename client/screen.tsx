import type { PluginScreenProps } from "@getpaseo/plugin/client";
import { useEffect, useMemo, useState } from "react";
import { View } from "react-native";
import type { Board, Item } from "../shared/dispatch";
import { ledger, type Queue } from "./board";
import { Details } from "./details";
import { AddProject, Capture } from "./forms";
import { EmptyQueue, List } from "./list";
import { Navigation, Search } from "./navigation";
import { ProjectIcons } from "./project-icons";
import { useDispatch } from "./queries";
import { Button, Host, Ink, Warning, fill, row, useUI } from "./ui";
import { shortcuts } from "./web";

export function DispatchScreen(props: PluginScreenProps) {
  return <Host.Provider value={props}><Dispatch key={props.host.id} /></Host.Provider>;
}

function Dispatch() {
  const { c, host, tone } = useUI();
  const state = useDispatch(host.id);
  const { board } = state;
  return <View style={{ ...fill, backgroundColor: tone.canvas }}>
    {(board.isError || board.isPaused) && <Warning message={board.data
      ? "Can’t refresh. Showing saved data." : "Couldn’t load Dispatch."} retry={() => void board.refetch()} />}
    {board.data ? <Workspace data={board.data} state={state} />
      : board.isPending && !board.isPaused && <View accessible accessibilityLabel="Loading Dispatch" style={{ padding: 20, gap: 18 }}>
        {[180, 270, 225].map(width => <View key={width} style={{ width, maxWidth: "100%", height: 16, backgroundColor: c.surface2 }} />)}
      </View>}
  </View>;
}

function Workspace({ data, state }: { data: Board; state: ReturnType<typeof useDispatch> }) {
  const { tone, phone, layout, params } = useUI();
  const [width, setWidth] = useState(0);
  const [queue, setQueue] = useState<Queue>("inbox");
  const [project, setProject] = useState<string | null>(null);
  const [search, setSearch] = useState<string | null>(null);
  const [id, select] = useState<string | null>(params.item ?? null);
  const [form, setForm] = useState<"capture" | "project" | "assign" | "icons" | null>(null);
  const split = !layout.compact && width >= 880;
  const left = split ? Math.max(368, Math.min(478, Math.round(width * 0.387))) : width;
  const view = useMemo(() => ledger(data, project, queue, search ?? ""), [data, project, queue, search]);
  const entries = useMemo(() => [...view.live, ...view.done], [view]);
  const active = data.items.find(item => item.id === id) ?? (split ? entries[0]?.item : undefined);
  const drilling = !split && !!active;
  function close() { setForm(null); state.clearError(); }
  function open(item: Item) { close(); select(item.id); }
  function go(next: Queue) { close(); setSearch(null); setQueue(next); select(null); }
  function capture() { state.clearError(); setForm(data.projects.length ? "capture" : "project"); }
  function advance() {
    close();
    const index = entries.findIndex(entry => entry.item.id === active?.id);
    const next = view.live[index + 1]?.item;
    select(split && queue !== "activity" && !search?.trim() ? next?.id ?? null : null);
  }
  useEffect(() => { select(params.item ?? null); }, [params.item]);
  useEffect(() => shortcuts(key => {
    if (state.pending || form) return false;
    if (key === "escape") {
      if (drilling) select(null);
      else if (search !== null) { setSearch(null); select(null); }
      else return false;
    } else if (key === "/" && !drilling) {
      setSearch(""); select(null);
    } else if (key === "c" && !state.disabled) capture();
    else if (key === "j" || key === "k") {
      const index = entries.findIndex(entry => entry.item.id === active?.id);
      const entry = entries[Math.max(0, index + (key === "j" ? 1 : -1))];
      if (!entry) return false;
      open(entry.item);
    } else return false;
    return true;
  }));
  const compact = phone || width < 760;
  const navigation = <Navigation compact={compact} queue={queue} counts={view.counts} go={go} capture={capture} disabled={state.disabled} />;
  const searchBox = <Search search={search} setSearch={text => { setSearch(text); select(null); }} />;
  return <View style={fill} onLayout={event => setWidth(event.nativeEvent.layout.width)}>
    {!drilling && <View style={{ ...row, gap: 16, paddingHorizontal: 16, paddingVertical: compact ? 8 : 14 }}>
      {!compact && navigation}
      {searchBox}
      {!compact && <Button label="Add task" icon="Plus" tonal disabled={state.disabled} onPress={capture} />}
    </View>}
    <View style={{ ...fill, flexDirection: "row", paddingBottom: split ? 14 : 0, paddingRight: split ? 14 : 0 }}>
      <View style={{ display: drilling ? "none" : "flex", width: split ? left : "100%" }}>
        <List split={split} entries={entries} board={data} view={view} queue={queue} project={project} selected={active?.id}
          search={search} clearSearch={() => { setSearch(null); select(null); }}
          filter={value => { setProject(value); select(null); }} go={go} open={open}
          addProject={() => { state.clearError(); setForm("project"); }}
          editIcons={() => { state.clearError(); setForm("icons"); }}
          refresh={() => void state.board.refetch()} refreshing={state.board.isFetching}
          disabled={state.disabled} pending={state.pending} />
      </View>
      {(active || split) && <View style={{ ...fill, backgroundColor: tone.paper, borderRadius: split ? 24 : 0, overflow: "hidden" }}>
        {active ? <Details key={active.id} item={active} project={data.projects.find(p => p.id === active.projectId)}
          actions={form && form !== "assign" ? { ...state, error: null } : state}
          patchStale={data.patch.stale} pin={() => select(active.id)} advance={advance} width={split ? width - left - 14 : width}
          back={drilling ? () => { close(); select(null); } : undefined}
          assigning={form === "assign"} setAssigning={show => setForm(show ? "assign" : null)} />
          : <View style={{ ...fill, alignItems: "center", justifyContent: "center" }}>
            {queue === "inbox" && !search?.trim() && (data.patch.stale || data.patch.error || !data.patch.lastRun)
              ? <Ink muted>Waiting for a current Patch report.</Ink>
              : <EmptyQueue split queue={queue} searching={!!search?.trim()} clearSearch={() => setSearch(null)} />}
          </View>}
      </View>}
    </View>
    {compact && !drilling && navigation}
    {form === "icons" && <ProjectIcons projects={data.projects} projectId={project} actions={state} close={close} />}
    {form === "capture" && <Capture board={data} projectId={project} actions={state} close={close}
      onCreated={chosen => { setProject(chosen); go("todo"); }} />}
    {form === "project" && <AddProject actions={state} close={close} onCreated={(result, root) => {
      const added = result.projects.find(p => p.roots.includes(root)) ??
        result.projects.find(p => !view.names.has(p.id));
      setProject(added?.id ?? null); go("inbox");
    }} />}
  </View>;
}
