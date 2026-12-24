import { Icon, ScrollView } from "@getpaseo/plugin/client/ui";
import { useState } from "react";
import { View } from "react-native";
import type { Item, Project } from "../shared/dispatch";
import { ProjectMark, TaskLabels } from "./marks";
import { age, canAssign, github, move, type Move } from "./board";
import { location, subject } from "./brief";
import { Assignment } from "./assignment";
import type { Actions } from "./forms";
import { RecordDetails, Review } from "./review";
import { Button, Field, Ink, Warning, fill, row, useUI } from "./ui";
import { openExternal } from "./web";

type Props = {
  item: Item; project?: Project; actions: Actions; width: number; advance: () => void;
  patchStale: boolean; pin: () => void;
  back?: () => void; assigning: boolean; setAssigning: (open: boolean) => void;
};

export function Details({ item, project, actions, width, advance, back, patchStale, pin, assigning, setAssigning }: Props) {
  const { tone, sm, meta, lg, content, phone, host, navigation } = useUI();
  const [draft, setDraft] = useState("");
  const [revision, setRevision] = useState(item.revision);
  const [linkFailed, setLinkFailed] = useState(false);
  const [writing, setWriting] = useState(false);
  const stale = (draft.length > 0 || assigning) && revision !== item.revision;
  const disabled = actions.disabled || stale;
  const assignable = canAssign(item, patchStale);
  const working = item.status === "working";
  const settled = item.status === "done";
  const padding = phone ? 18 : width < 600 ? 24 : 32;
  const { agentId, url } = item;
  const link = github(url);
  const title = subject(item.title);
  const noteOpen = !!item.question || writing || !!draft;
  const showSummary = !item.review && !!item.summary && item.summary !== item.question && item.summary !== item.title;
  function edit(text: string) {
    if (!draft && !assigning) {
      pin();
      setRevision(item.revision);
    }
    setDraft(text);
  }
  function change(status: Move) {
    if (!disabled) actions.save(move(item, status, draft), () => { setDraft(""); advance(); });
  }
  function start() {
    if (!assignable) return;
    pin();
    if (!draft) setRevision(item.revision);
    actions.clearError();
    setAssigning(true);
  }
  function open() {
    if (!url) return;
    setLinkFailed(false);
    void openExternal(url).catch(error => {
      console.error("Dispatch GitHub link failed", error);
      setLinkFailed(true);
    });
  }
  const sourceLink = link && <Button label={item.kind === "pr" ? "Open PR" : "GitHub"} icon="ExternalLink"
    small={phone} primary={!settled && !item.question} outlined={settled || !!item.question} onPress={open} />;
  const buttons = <View style={{ ...row, flexWrap: "wrap", gap: 8, justifyContent: phone ? "center" : "flex-start" }}>
    {!item.question && sourceLink}
    {settled ? <Button primary label="Reopen" icon="RotateCcw" disabled={disabled}
      onPress={() => change(item.kind === "todo" ? "todo" : "inbox")} />
      : <>
        {assignable && <Button primary={!link || !!item.question} tonal={link && !item.question} small={phone}
          label={item.question ? "Reply & assign" : "Assign"} icon="Send" disabled={disabled} onPress={start} />}
        <Button primary={!assignable && !link} outlined={assignable || link} small={phone}
          label={phone ? "Done" : "Mark handled"} icon="Check" disabled={disabled} onPress={() => change("done")} />
        {item.question && sourceLink}
      </>}
  </View>;
  const extras = !item.question && <>
    {!settled && <Button label={writing ? "Hide note" : "Add note"} icon={writing ? "ChevronUp" : "Pencil"}
      disabled={actions.pending || !!draft} onPress={() => setWriting(!writing)} />}
    {agentId && navigation && <Button label="Open agent" icon="ArrowUpRight"
      onPress={() => navigation.openAgent({ agentId, serverId: host.id })} />}
  </>;
  return <View style={fill}>
    <View style={{ ...row, paddingHorizontal: phone ? 8 : 18, minHeight: 60, gap: 6,
      borderBottomWidth: 1, borderColor: tone.divider }}>
      {back ? <Button label="Back to list" icon="ArrowLeft" iconOnly onPress={back} disabled={actions.pending} />
        : <View style={fill}><TaskLabels item={item} /></View>}
      {back && <View style={fill} />}
      {!settled && item.status !== "todo" && <Button label="Move to tasks" icon="ListPlus" small
        disabled={disabled} onPress={() => change("todo")} />}
      {!settled && item.status !== "watching" && <Button label="Watch" small icon="Clock"
        disabled={disabled} onPress={() => change("watching")} />}
    </View>
    <ScrollView style={fill} keyboardShouldPersistTaps="handled" contentContainerStyle={{
      padding, alignItems: "center", paddingBottom: 32,
    }}>
      <View style={{ width: "100%", maxWidth: 740, gap: 22 }}>
        <View style={{ gap: 12 }}>
          {back && <TaskLabels item={item} />}
          <Ink heading={back ? 1 : 2} style={{ fontSize: Math.max(lg, phone ? 24 : 28),
            letterSpacing: -0.55, fontWeight: "600" }}>{title}</Ink>
          <View style={{ ...row, gap: 8 }}>
            {project && <ProjectMark project={project} size={18} />}
            <Ink muted style={{ fontSize: sm, flexShrink: 1 }}>{location(item, project?.name ?? item.projectId)}</Ink>
            <Ink muted style={{ fontSize: meta }}>·  {age(item.updatedAt)}</Ink>
          </View>
          {linkFailed && <Warning message="Couldn’t open GitHub." retry={open} />}
        </View>
        {item.question && <View style={{ backgroundColor: tone.subtle, padding: 18, gap: 10, borderRadius: 20 }}>
          <View style={{ ...row, gap: 9 }}>
            <Icon name="Bot" size={20} color={tone.primary} />
            <Ink style={{ fontWeight: "600", flex: 1 }}>{item.owner || "Agent"}</Ink>
            {agentId && navigation && <Button label="Open agent" iconOnly icon="ArrowUpRight"
              onPress={() => navigation.openAgent({ agentId, serverId: host.id })} />}
          </View>
          <Ink style={{ fontSize: Math.max(17, content), lineHeight: Math.max(25, content * 1.5) }}>{item.question}</Ink>
        </View>}
        {item.review && <Review review={item.review} summary={item.summary} />}
        {showSummary && <Ink style={{ fontSize: content, lineHeight: Math.round(content * 1.55) }}>{item.summary}</Ink>}
        {working && <Ink muted>Move to tasks to reassign. This won’t stop the agent.</Ink>}
        {!settled && item.source === "patch" && patchStale &&
          <Warning message="Refresh Patch before assigning." />}
        {!settled && noteOpen && <View style={{ gap: 8 }}>
          <Field value={draft} onChangeText={edit} maxLength={240} editable={!actions.pending}
            autoFocus={writing && !item.question} accessibilityLabel="Note"
            placeholder={item.question ? "Your answer" : "Add a note"} />
          {!!draft && <View style={{ ...row, gap: 8 }}>
            <Ink muted style={{ flex: 1, fontSize: meta }}>{draft.length}/240</Ink>
            <Button label="Save note" link disabled={disabled || !draft.trim()}
              onPress={() => actions.save({ action: "note", id: item.id, revision: item.revision,
                note: draft.trim() }, () => { setDraft(""); setWriting(false); })} />
          </View>}
        </View>}
        {stale && <Warning message="This item changed. Review it before saving." retry={() => setRevision(item.revision)} />}
        {actions.error && !assigning && <Warning message={actions.error} />}
        {!phone && buttons}
        <RecordDetails item={item} extras={extras} />
      </View>
    </ScrollView>
    {phone && <View style={{ borderTopWidth: 1, borderColor: tone.divider, paddingHorizontal: 8, paddingVertical: 12 }}>
      {buttons}
    </View>}
    {assigning && <Assignment item={item} actions={{ ...actions, disabled: disabled || !assignable,
      error: stale ? "This item changed. Cancel and review it."
        : !assignable ? "Assignment unavailable. Cancel and refresh." : actions.error }}
      note={draft} setNote={edit} close={() => { setAssigning(false); actions.clearError(); }}
      onSaved={() => { setDraft(""); setAssigning(false); advance(); }} />}
  </View>;
}
