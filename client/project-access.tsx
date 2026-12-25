import { useState } from "react";
import { View } from "react-native";
import type { Board } from "../shared/dispatch";
import { initialAccess, mode, operation, type Access, type Operation } from "../shared/access";
import { Form, type Actions } from "./forms";
import { Button, Ink, Warning, row } from "./ui";

const modes: Record<Access["mode"], string> = {
  full: "Full", read: "Read only", restricted: "Restricted", disabled: "Disabled",
};
const labels: Record<Operation, string> = {
  list: "List tasks", add: "Add tasks", claim: "Claim", progress: "Report progress", release: "Release",
  complete: "Complete", ask: "Ask for decisions", task_icon: "Task icons", project_icon: "Project icon",
};
const choices = { ...row, flexWrap: "wrap", gap: 6 } as const;

type Props = { board: Board; projectId: string | null; actions: Actions; close: () => void };

export function ProjectAccess({ board, projectId, actions, close }: Props) {
  const [id, select] = useState(projectId ?? board.projects[0]?.id);
  const project = board.projects.find(p => p.id === id);
  const access = project?.access ?? initialAccess();
  const revision = board.accessRevision;
  function change(patch: Partial<Access>) {
    actions.save({ action: "projectAccess", projectId: id, revision, access: { ...access, ...patch } }, actions.clearError);
  }
  function toggle(label: string, selected: boolean, onPress: () => void) {
    return <Button key={label} label={label} icon={selected ? "SquareCheck" : "Square"} outlined selected={selected}
      disabled={actions.disabled} onPress={onPress} />;
  }
  return <Form title="Project access" actions={actions} close={close}>
    <View style={choices}>
      {toggle("Enable Dispatch agent tools", board.agentTools, () =>
        actions.save({ action: "agentTools", revision, enabled: !board.agentTools }, actions.clearError))}
    </View>
    {!board.agentTools && <Ink muted>Agent tools and assignments are off for all projects. Sharing is unchanged.</Ink>}
    <Ink heading={2}>Project</Ink>
    <View style={choices}>{board.projects.map(p => <Button key={p.id} label={p.name} selected={id === p.id}
      outlined disabled={actions.pending} onPress={() => { actions.clearError(); select(p.id); }} />)}</View>
    {project && <>
      <Ink heading={2}>Agent tools</Ink>
      <View style={choices}>{mode.options.map(value => <Button key={value} label={modes[value]} outlined
        selected={access.mode === value} disabled={actions.disabled} onPress={() => change({ mode: value })} />)}</View>
      {access.mode === "restricted" && <View style={choices}>{operation.options.map(key => {
        const selected = access.allowed.includes(key);
        return toggle(labels[key], selected, () => change({ allowed: selected
          ? access.allowed.filter(op => op !== key) : [...access.allowed, key] }));
      })}</View>}
      <Ink muted>Restrictions apply immediately. Reopen an agent to refresh its tools. Assignments require List tasks and Complete.</Ink>
      <Ink heading={2}>Switchboard inbox</Ink>
      <Ink muted>Project ID: {id}</Ink>
      <Ink muted>Share tasks, decisions and recent history with mapped Switchboard browsers. This is separate from Phone access.</Ink>
      <View style={choices}>
        {toggle("Publish snapshots", access.publish, () => change({ publish: !access.publish, actions: false }))}
        {access.publish && toggle("Accept owner actions", access.actions, () => change({ actions: !access.actions }))}
      </View>
      {access.actions && <Ink muted>Owners can mark tasks done or answer decisions. Answers return tasks to the queue.</Ink>}
    </>}
    {actions.error && <Warning message={actions.error} />}
    <Button label="Done" primary disabled={actions.pending} onPress={close} />
  </Form>;
}
