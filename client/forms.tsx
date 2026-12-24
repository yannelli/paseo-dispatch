import { Modal } from "@getpaseo/plugin/client/ui";
import { useState } from "react";
import { View } from "react-native";
import type { Board, Item } from "../shared/dispatch";
import { assign } from "./board";
import { useCandidates, type Save } from "./queries";
import { Button, Field, Ink, Warning, row, useUI } from "./ui";

export type Actions = {
  save: Save; disabled: boolean; pending: boolean; error: string | null; clearError: () => void;
};

type Common = { actions: Actions; close: () => void };

export function Assignment({ item, note, actions, close, onSaved, setNote }: Common & {
  item: Item; note: string; setNote: (value: string) => void; onSaved: () => void;
}) {
  const { host } = useUI();
  const candidates = useCandidates(host.id, item.projectId);
  const [chosen, choose] = useState<string | null>(null);
  const [filter, setFilter] = useState("");
  const available = candidates.data ?? [];
  const visible = available.filter(agent => agent.name.toLowerCase().includes(filter.trim().toLowerCase()));
  const selected = visible.find(agent => agent.id === chosen);
  return <Modal open title="Assign to agent" onOpenChange={open => { if (!open && !actions.pending) close(); }}>
    <Modal.Content>
      <Ink lines={2} style={{ fontWeight: "600" }}>{item.title}</Ink>
      {candidates.isError || candidates.isPaused
        ? <Warning message="Couldn’t load agents." retry={() => void candidates.refetch()} />
        : candidates.isFetching ? <Ink muted>Loading agents…</Ink>
        : !available.length ? <Ink muted>No eligible agents for this project.</Ink>
        : <>
          {available.length > 6 && <Field accessibilityLabel="Find agent" placeholder="Find agent"
            value={filter} onChangeText={setFilter} />}
          {!visible.length && <Ink muted>No matching agents.</Ink>}
          {visible.map(agent => <Button key={agent.id} label={[agent.name, agent.status].filter(Boolean).join(" · ")}
            icon={chosen === agent.id ? "Check" : "Bot"} selected={chosen === agent.id}
            disabled={actions.pending} onPress={() => choose(agent.id)} />)}
        </>}
      <Field accessibilityLabel="Assignment note" placeholder="Add instructions" maxLength={240}
        value={note} editable={!actions.pending} onChangeText={setNote} />
      {actions.error && <Warning message={actions.error} />}
      <View style={row}>
        <Button label="Cancel" disabled={actions.pending} onPress={close} />
        <Button primary expand label={actions.pending ? "Assigning…" : "Assign"} icon="Send"
          disabled={!selected || actions.disabled || !candidates.isSuccess || candidates.fetchStatus !== "idle"}
          onPress={() => { if (selected) actions.save(assign(item, selected.id, note), onSaved); }} />
      </View>
    </Modal.Content>
  </Modal>;
}

export function Capture({ board, projectId, actions, close, onCreated }: Common & {
  board: Board; projectId: string | null; onCreated: (id: string) => void;
}) {
  const [title, setTitle] = useState("");
  const [project, choose] = useState(projectId ?? board.projects[0]?.id);
  const [summary, setSummary] = useState("");
  const valid = title.trim() && board.projects.some(p => p.id === project);
  function submit() {
    if (!valid || actions.disabled) return;
    actions.save({ action: "create", title: title.trim(), projectId: project,
      ...(summary.trim() && { summary: summary.trim() }) }, () => onCreated(project));
  }
  return <Modal open title="Add task" onOpenChange={open => { if (!open && !actions.pending) close(); }}>
    <Modal.Content>
      <Field autoFocus accessibilityLabel="Task title" value={title} onChangeText={setTitle}
        placeholder="What needs doing?" maxLength={100} onSubmitEditing={submit} editable={!actions.pending} />
      <Field accessibilityLabel="Next step" placeholder="Next step (optional)" maxLength={240}
        value={summary} onChangeText={setSummary} onSubmitEditing={submit} editable={!actions.pending} />
      <Ink muted>Project</Ink>
      <View style={{ ...row, flexWrap: "wrap", gap: 6 }}>
        {board.projects.map(p => <Button key={p.id} label={p.name} selected={project === p.id}
          icon={p.id === project ? "Check" : undefined} outlined onPress={() => choose(p.id)} disabled={actions.pending} />)}
      </View>
      {actions.error && <Warning message={actions.error} />}
      <View style={row}>
        <Button label="Cancel" onPress={close} disabled={actions.pending} />
        <Button label={actions.pending ? "Adding…" : "Add task"} primary expand disabled={!valid || actions.disabled} onPress={submit} />
      </View>
    </Modal.Content>
  </Modal>;
}

export function AddProject({ actions, close, onCreated }: Common & { onCreated: (board: Board, root: string) => void }) {
  const [name, setName] = useState("");
  const [root, setRoot] = useState("");
  const absolute = /^(?:\/|[A-Za-z]:[\\/])/.test(root.trim());
  return <Modal open title="Add project" onOpenChange={open => { if (!open && !actions.pending) close(); }}>
    <Modal.Content>
      <Field accessibilityLabel="Project name" autoFocus maxLength={40} placeholder="Project name" value={name}
        editable={!actions.pending} onChangeText={setName} />
      <Field accessibilityLabel="Absolute project folder" maxLength={500} autoCapitalize="none" autoCorrect={false}
        placeholder="/path/to/project" value={root} editable={!actions.pending} onChangeText={setRoot} />
      <Ink muted>Use the full path to an existing folder on this host.</Ink>
      {actions.error && <Warning message={actions.error} />}
      <View style={row}>
        <Button label="Cancel" onPress={close} disabled={actions.pending} />
        <Button label={actions.pending ? "Adding…" : "Add project"} primary expand
          disabled={!name.trim() || !absolute || actions.disabled}
          onPress={() => actions.save({ action: "project", name: name.trim(), root: root.trim() },
            result => onCreated(result, root.trim()))} />
      </View>
    </Modal.Content>
  </Modal>;
}
