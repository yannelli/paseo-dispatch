import { useState } from "react";
import { View } from "react-native";
import type { Project } from "../shared/dispatch";
import { mark, type Preset } from "../shared/visuals";
import { Form, type Actions } from "./forms";
import { IconUpload } from "./icon-upload";
import { MarkIcon, ProjectMark } from "./marks";
import { symbols } from "./symbols";
import { Button, Field, Ink, row, Warning } from "./ui";

const choices = ["code", "review", "server", "app", "web", "data", "bot", "package"] as const;

type Props = {
  projects: Project[]; projectId: string | null; actions: Actions; close: () => void;
};

export function ProjectIcons({ projects, projectId, actions, close }: Props) {
  const [id, select] = useState(projectId ?? projects[0].id);
  const project = projects.find(p => p.id === id)!;
  return <Form title="Project icons" actions={actions} close={close}>
    <View style={{ ...row, flexWrap: "wrap", gap: 5 }}>
      {projects.map(p => <Button key={p.id} label={p.name} selected={id === p.id} disabled={actions.pending}
        onPress={() => { actions.clearError(); select(p.id); }} />)}
    </View>
    <Picker key={id} project={project} actions={actions} close={close} />
  </Form>;
}

function Picker({ project, actions, close }: { project: Project; actions: Actions; close: () => void }) {
  const current = project.icon;
  const [revision] = useState(project.iconRevision ?? 0);
  const [mode, choose] = useState<Preset | "auto" | "custom" | "image">(
    !current ? "auto" : "preset" in current ? current.preset : "png" in current ? "image" : "custom");
  const [image, setImage] = useState(current && "png" in current ? current : null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [path, setPath] = useState(current && "path" in current ? current.path : "");
  const [color, setColor] = useState(current && "color" in current ? current.color : "#3979CD");
  const custom = mark.safeParse({ path, color });
  const value = mode === "auto" ? null : mode === "image" ? image :
    mode === "custom" ? custom.data ?? null : { preset: mode };
  const invalid = mode !== "auto" && !value;
  function select(next: typeof mode) {
    setError("");
    choose(next);
  }
  const changed = revision !== (project.iconRevision ?? 0);
  return <>
    <View style={{ ...row, gap: 16 }}>
      <View style={{ width: 44, alignItems: "center" }}>
        {value ? <MarkIcon mark={value} size={36} /> :
          !invalid && <ProjectMark project={{ ...project, icon: undefined, agentIcon: undefined }} size={36} />}
      </View>
      <View style={{ flex: 1 }}>
        <IconUpload onStart={() => { setBusy(true); setError(""); }}
          onPick={icon => { setBusy(false); setImage(icon); select("image"); }}
          onError={message => { setBusy(false); setError(message); }} />
      </View>
    </View>
    {error ? <Warning message={error} /> :
      <Ink muted>{busy ? "Resizing…" : "SVG, PNG, JPG, WebP, GIF or AVIF · 8 MB"}</Ink>}
    <View style={{ ...row, gap: 8, flexWrap: "wrap" }}>
      <Button label="Automatic" selected={mode === "auto"} disabled={busy} onPress={() => select("auto")} />
      <Button label="Custom SVG" selected={mode === "custom"} disabled={busy} onPress={() => select("custom")} />
      {image && <Button label="Image" selected={mode === "image"} disabled={busy} onPress={() => select("image")} />}
    </View>
    {mode === "custom" ? <>
      <Ink>SVG path</Ink>
      <Field accessibilityLabel="SVG path" autoCapitalize="none" autoCorrect={false}
        placeholder="M3 12 L12 3 L21 12 L12 21 Z" value={path} onChangeText={setPath} />
      <Ink muted>24 × 24. Use M, L, H, V, Q, C or Z.</Ink>
      <View style={{ ...row, gap: 12 }}>
        <Ink>Color</Ink>
        <View style={{ flex: 1 }}><Field accessibilityLabel="Icon color" autoCapitalize="none" autoCorrect={false}
          placeholder="#3979CD" value={color} onChangeText={setColor} /></View>
      </View>
      {invalid && !!path && <Ink>Check the path and six-digit hex color.</Ink>}
    </> : <>
      <View style={{ ...row, flexWrap: "wrap", gap: 8 }}>
        {choices.map(key =>
          <Button key={key} label={symbols[key].label} leading={<MarkIcon mark={{ preset: key }} />}
            selected={mode === key} outlined disabled={busy} onPress={() => select(key)} />)}
      </View>
    </>}
    {changed ? <Warning message="Icon changed. Reopen to edit." /> : actions.error && <Warning message={actions.error} />}
    <View style={row}>
      <Button label="Cancel" disabled={actions.pending} onPress={close} />
      <Button label="Save icon" primary expand disabled={actions.disabled || busy || !!error || invalid || changed}
        onPress={() => actions.save({ action: "projectIcon", projectId: project.id, revision, icon: value }, close)} />
    </View>
  </>;
}
