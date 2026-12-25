import { Icon, ScrollView } from "@getpaseo/plugin/client/ui";
import { useEffect, useRef, useState } from "react";
import { Pressable, View, type ScrollView as NativeScroll } from "react-native";
import type { Project } from "../shared/dispatch";
import { Form, type Actions } from "./forms";
import { PhoneAccess } from "./phone-access";
import { ProjectMark } from "./marks";
import { layouts, projectTabs, type Preferences } from "./tabs";
import { Button, Field, Ink, row, useUI } from "./ui";

type Props = {
  width: number; projects: Project[]; decisions: Map<string, number>; selected: string | null;
  select: (id: string | null) => void; open: () => void; mode: Preferences["desktop"]; pinned: string[];
};

export function ProjectTabs({ width, projects, decisions, selected, select, open, mode, pinned }: Props) {
  const { tone, gutter, compact, sm, meta } = useUI();
  const [sizes, measure] = useState(new Map<string, number>());
  const scroll = useRef<NativeScroll>(null);
  const [activeY, setActiveY] = useState(0);
  const gap = compact ? 16 : 32;
  const space = width - gutter * 2 - 44 - gap - 44 - 8;
  const { visible, overflow, gap: spacing } = projectTabs(projects, pinned, selected, mode, space, sizes, gap);
  const maxWidth = Math.max(44, Math.min(220, space - (overflow ? 28 : 0)));
  const scrolling = mode === "Scroll";
  const stack = mode === "Stack";
  const offset = visible.slice(0, Math.max(0, visible.findIndex(p => p.id === selected)))
    .reduce((sum, p) => sum + (sizes.get(p.id) ?? 112) + gap, 0);
  useEffect(() => {
    if (scrolling) scroll.current?.scrollTo({ x: offset, animated: false });
    if (stack) scroll.current?.scrollTo({ y: selected ? activeY : 0, animated: false });
  }, [offset, activeY, selected, scrolling, stack, width]);
  function tab(project?: Project, hidden = false) {
    const id = project?.id ?? null;
    const count = id && decisions.get(id);
    const current = selected === id;
    const color = current ? tone.selectedInk : tone.muted;
    const name = project?.name ?? "All";
    const label = <>
      {hidden ? <View style={{ width: 16 }} /> : project ? <ProjectMark project={project} size={16} />
        : <Icon name="Layers" size={16} color={color} />}
      <Ink lines={1} style={{ color, flexShrink: 1, fontSize: sm, fontWeight: current ? "600" : "500" }}>{name}</Ink>
      {!!count && <Ink style={{ fontSize: meta, fontWeight: "600" }}>{count}</Ink>}
    </>;
    const style = { ...row, height: compact ? 44 : 48, gap: 8, minWidth: 44 };
    if (hidden && id) return <View key={id} style={{ ...style, maxWidth: 220 }}
      onLayout={e => {
        const size = Math.ceil(e.nativeEvent.layout.width);
        measure(old => old.get(id) === size ? old : new Map(old).set(id, size));
      }}>{label}</View>;
    return <Pressable key={id ?? "all"} accessibilityRole="tab" accessibilityState={{ selected: current }}
      accessibilityLabel={name + (count ? " " + count : "")} onPress={() => select(id)}
      onLayout={stack && current ? e => setActiveY(e.nativeEvent.layout.y) : undefined}
      style={({ pressed }) => ({ ...style, maxWidth: project ? maxWidth : 44, opacity: pressed ? 0.62 : 1 })}>
      {label}
      {current && <View style={{ position: "absolute", bottom: 0, left: 0, right: 0,
        height: 3, borderRadius: 2, backgroundColor: tone.accent }} />}
    </Pressable>;
  }
  const items = visible.map(project => tab(project));
  return <View style={{ flexDirection: "row", alignItems: "flex-start", paddingHorizontal: gutter,
    borderBottomWidth: 1, borderColor: tone.divider }}>
    {tab()}
    <View pointerEvents="none" aria-hidden style={{ position: "absolute", height: 0, width, overflow: "hidden" }}>
      <View style={{ position: "absolute", flexDirection: "row", width: Math.max(1, projects.length) * 224 }}>
        {projects.map(p => tab(p, true))}
      </View>
    </View>
    <View style={{ flex: 1, minWidth: 0, marginLeft: gap, marginRight: 8 }}>
      {scrolling ? <ScrollView ref={scroll} horizontal showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ ...row, gap }}>{items}</ScrollView>
        : stack ? <ScrollView ref={scroll} style={{ maxHeight: 144 }} contentContainerStyle={{ ...row, flexWrap: "wrap", columnGap: spacing }}>
          {items}</ScrollView> : <View style={{ ...row, gap: spacing, overflow: "hidden" }}>{items}</View>}
    </View>
    <Pressable accessibilityRole="button" accessibilityLabel={overflow ? "More projects" : "Project settings"}
      style={{ ...row, justifyContent: "flex-end", gap: 4, width: overflow ? 72 : 44, height: compact ? 44 : 48 }}
      onPress={open}>
      {overflow && <Ink muted>More</Ink>}
      <Icon name={overflow ? "ChevronDown" : "SlidersHorizontal"} size={16} color={tone.muted} />
    </Pressable>
  </View>;
}

type Settings = Pick<Props, "projects" | "selected" | "select"> & {
  values: Preferences; save: (patch: Partial<Preferences>) => void; actions: Actions; close: () => void;
  add: () => void; icons: () => void; access: () => void; saving: boolean;
};

export function ProjectSettings({ projects, selected, select, values, save, close, actions, add, icons, access, saving }: Settings) {
  const { compact, tone } = useUI();
  const device = compact ? "phone" : "desktop";
  const [search, filter] = useState("");
  const { pinned } = values;
  return <Form actions={actions} close={close} title="Project settings">
    <View style={{ ...row, gap: 8, flexWrap: "wrap" }}>
      <Button label="Project access" icon="Shield" onPress={access} disabled={actions.disabled} />
      <Button label="Project icons" icon="Palette" onPress={icons} disabled={actions.disabled} />
      <Button label="Add project" icon="FolderPlus" onPress={add} disabled={actions.disabled} />
    </View>
    <PhoneAccess projects={projects} />
    <Ink muted>{compact ? "Phone tabs" : "Desktop tabs"}</Ink>
    <View style={{ ...row, flexWrap: "wrap", gap: 4 }}>
      {layouts.map(mode => <Button small key={mode} label={mode} selected={values[device] === mode}
        disabled={saving} onPress={() => save({ [device]: mode })} />)}
    </View>
    <Field placeholder="Find project" accessibilityLabel="Find project" value={search} onChangeText={filter} />
    <View>{projects.filter(p => p.name.toLowerCase().includes(search.trim().toLowerCase())).map(p => {
      const favorite = pinned.includes(p.id);
      return <View key={p.id} style={row}>
        <Pressable accessibilityRole="button" accessibilityLabel={p.name} onPress={() => { select(p.id); close(); }}
          style={{ ...row, flex: 1, minHeight: 44, gap: 8 }}>
          <ProjectMark project={p} /><Ink style={{ flex: 1 }}>{p.name}</Ink>
          {selected === p.id && <Icon name="Check" size={16} color={tone.primary} />}
        </Pressable>
        <Button iconOnly icon={favorite ? "PinOff" : "Pin"} label={(favorite ? "Unpin " : "Pin ") + p.name}
          selected={favorite} disabled={saving} onPress={() =>
            save({ pinned: favorite ? pinned.filter(id => id !== p.id) : [p.id, ...pinned] })} />
      </View>;
    })}</View>
    <Button label="Done" primary onPress={close} />
  </Form>;
}
