import { useProjects } from "@getpaseo/plugin/client";
import { Icon, ProjectIcon } from "@getpaseo/plugin/client/ui";
import { Image, View } from "react-native";
import type { Item, Project } from "../shared/dispatch";
import { svgIcon, type Mark } from "../shared/visuals";
import { backing, kinds, matchingProjects, priorities, stateSymbol, symbols, tint, type SymbolSpec } from "./symbols";
import { attentionIcon } from "./artwork";
import { Ink, row, useUI } from "./ui";

export function SymbolIcon({ spec, size = 16 }: { spec: SymbolSpec; size?: number }) {
  const { c } = useUI();
  return <Icon name={spec.name} color={tint(spec.tone, c)} size={size} />;
}

export function SymbolLabel({ spec, mark }: { spec: SymbolSpec; mark?: Mark }) {
  const { meta } = useUI();
  return <View style={{ ...row, gap: 4 }}>
    {mark ? <MarkIcon mark={mark} /> : <SymbolIcon spec={spec} />}
    <Ink style={{ fontSize: meta, fontWeight: "500" }}>{spec.label}</Ink>
  </View>;
}

export function TaskLabels({ item }: { item: Item }) {
  const status = stateSymbol(item);
  const type = kinds[item.kind];
  return <View style={{ ...row, flexWrap: "wrap", gap: 14 }}>
    <SymbolLabel spec={status} />
    {!item.ref && !item.question && type !== status && <SymbolLabel spec={type} />}
    {item.category && <SymbolLabel spec={symbols[item.category]} mark={item.icon} />}
    {!item.category && item.icon && ("preset" in item.icon
      ? <SymbolLabel spec={symbols[item.icon.preset]} /> : <MarkIcon mark={item.icon} />)}
    {item.priority && <SymbolLabel spec={priorities[item.priority]} />}
  </View>;
}

export function MarkIcon({ mark, size = 17 }: { mark: NonNullable<Project["icon"]>; size?: number }) {
  const { c } = useUI();
  if ("png" in mark) {
    return <Image source={{ uri: "data:image/png;base64," + mark.png }}
      resizeMode="contain" style={{ width: size, height: size }} />;
  }
  if ("preset" in mark) {
    return <SymbolIcon spec={symbols[mark.preset]} size={size} />;
  }
  const bg = backing(mark.color, c.surface0);
  return <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center",
    backgroundColor: bg, borderRadius: 4 }}>
    <Icon icon={svgIcon(mark.path)} color={mark.color} size={bg ? size - 2 : size} />
  </View>;
}

function AutomaticIcon({ project, size }: { project: Project; size: number }) {
  const { host, c, tone } = useUI();
  const [match] = useProjects(matchingProjects(project, host.id));
  if (match) return <ProjectIcon project={match} displayName={project.name} size={size} />;
  if (project.agentIcon) return <MarkIcon mark={project.agentIcon} size={size} />;
  if (project.id === "patch") return <Icon icon={attentionIcon} size={size} color={tone.muted} />;
  if (project.id === "pi-rust") return <Icon name="CodeXml" size={size} color={tone.muted} />;
  return <View style={{ height: size, width: size, borderRadius: 4, backgroundColor: c.surface2,
    alignItems: "center", justifyContent: "center" }}>
    <Ink style={{ fontSize: size * 0.75, fontWeight: "600" }}>{Array.from(project.name)[0]?.toUpperCase()}</Ink>
  </View>;
}

export function ProjectMark({ project, size = 17 }: { project: Project; size?: number }) {
  return project.icon ? <MarkIcon mark={project.icon} size={size} /> : <AutomaticIcon project={project} size={size} />;
}
