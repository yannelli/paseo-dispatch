import { Icon, ScrollView } from "@getpaseo/plugin/client/ui";
import { useState } from "react";
import { View } from "react-native";
import { canHandoff } from "../shared/access";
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
  agentTools: boolean; patchStale: boolean; pin: () => void;
  back?: () => void; assigning: boolean; setAssigning: (open: boolean) => void;
};

export function Details({ item, project, agentTools, actions, width, advance, back, patchStale, pin, assigning, setAssigning }: Props) {
  const { tone, sm, meta, lg, content, compact: phone, split, gutter, host, navigation } = useUI();
  const [draft, setDraft] = useState("");
  const [revision, setRevision] = useState(item.revision);
  const [linkFailed, setLinkFailed] = useState(false);
  const [more, setMore] = useState(false);
  const [writing, setWriting] = useState(false);
  const stale = (draft.length > 0 || assigning) && revision !== item.revision;
  const disabled = actions.disabled || stale;
  const assignable = canHandoff(agentTools, project?.access) && canAssign(item, patchStale);
  const working = item.status === "working";
  const settled = item.status === "done";
  const padding = split ? width >= 800 ? 48 : 40 : gutter;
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
  const sourceLink = link && <Button label={item.kind === "pr" ? "Open PR" : "GitHub"} icon="ArrowUpRight"
    small={phone} expand={phone} primary={!settled && !item.question} outlined={settled || !!item.question} onPress={open} />;
  const direct = !link || !!item.question;
  const assignLabel = working ? "Reassign" : item.question ? "Reply & assign" : "Assign";
  const buttons = <View style={{ ...row, flexWrap: "wrap", gap: 12 }}>
    {!item.question && sourceLink}
    {settled ? <Button primary expand={phone} label="Reopen" icon="RotateCcw" disabled={disabled}
      onPress={() => change(item.kind === "todo" ? "todo" : "inbox")} />
      : <>
        {assignable && direct && <Button primary small={phone} expand={phone}
          label={assignLabel} icon="Send" disabled={disabled} onPress={start} />}
        <Button primary={!assignable && !link} outlined={assignable || link} small={phone} expand={phone}
          label={phone && width < 370 ? "Done" : "Mark handled"} icon="Check" disabled={disabled} onPress={() => change("done")} />
      </>}
  </View>;
  const extras = item.question ? sourceLink : <>
    {assignable && !direct && <Button link small={phone} label={assignLabel} icon="UserPlus" disabled={disabled} onPress={start} />}
    {!settled && <Button link small={phone} label={writing ? "Hide note" : "Add note"} icon={writing ? "ChevronUp" : "Pencil"}
      disabled={actions.pending || !!draft} onPress={() => setWriting(!writing)} />}
    {agentId && navigation && <Button label="Open agent" icon="ArrowUpRight"
      onPress={() => navigation.openAgent({ agentId, serverId: host.id })} />}
  </>;
  return <View style={fill}>
    <View style={{ ...row, marginHorizontal: padding, minHeight: 56, gap: 8,
      borderBottomWidth: 1, borderColor: tone.divider }}>
      {back && <Button label="Back to list" icon="ArrowLeft" iconOnly onPress={back} disabled={actions.pending} />}
      <View style={{ ...row, ...fill, gap: 8 }}>
        {item.ref ? <Icon name={item.kind === "pr" ? "GitPullRequest" : "CircleDot"} size={17} color={tone.review} />
          : project && <ProjectMark project={project} size={18} />}
        <Ink lines={1} style={{ color: tone.copy, flexShrink: 1 }}>{location(item, project?.name ?? item.projectId)}</Ink>
      </View>
      {!phone && !settled && item.status !== "watching" && <Button label="Watch" link icon="Eye"
        disabled={disabled} onPress={() => change("watching")} />}
      {!settled && (phone || item.status !== "todo") && <Button label="More actions" icon="Ellipsis" iconOnly
        selected={more} onPress={() => setMore(!more)} />}
    </View>
    {more && <View style={{ ...row, justifyContent: "flex-end", marginHorizontal: padding, gap: 12 }}>
      {!settled && item.status !== "todo" && <Button label="Move to tasks" icon="ListPlus" link
        disabled={disabled} onPress={() => change("todo")} />}
      {phone && !settled && item.status !== "watching" && <Button label="Watch" link icon="Eye"
        disabled={disabled} onPress={() => change("watching")} />}
    </View>}
    <ScrollView style={fill} keyboardShouldPersistTaps="handled" contentContainerStyle={{
      paddingHorizontal: padding, paddingTop: 24, paddingBottom: 32,
    }}>
      <View style={{ width: "100%", maxWidth: 800, gap: phone ? 24 : 32 }}>
        <View style={{ gap: 12 }}>
          <Ink heading={back ? 1 : 2} style={{ fontSize: Math.max(lg, phone ? 26 : 32), lineHeight: phone ? 32 : 40,
            letterSpacing: -0.8, fontWeight: "600" }}>{title}</Ink>
          {item.review ? <Ink muted style={{ fontSize: meta }}>
            {[item.review.author && "@" + item.review.author, item.review.head.slice(0, 8)].filter(Boolean).join("  ·  ")}
          </Ink> : <View style={{ ...row, gap: 8, flexWrap: "wrap" }}>
            <TaskLabels item={item} />
            <Ink muted style={{ fontSize: sm }}>·  {age(item.updatedAt)}</Ink>
          </View>}
          {linkFailed && <Warning message="Couldn’t open GitHub." retry={open} />}
        </View>
        {item.question && <View style={{ backgroundColor: tone.subtle, padding: 16, gap: 12, borderRadius: 12 }}>
          <View style={{ ...row, gap: 9 }}>
            <Icon name="Bot" size={20} color={tone.primary} />
            <Ink style={{ fontWeight: "600", flex: 1 }}>{item.owner || "Agent"}</Ink>
            {agentId && navigation && <Button label="Open agent" iconOnly icon="ArrowUpRight"
              onPress={() => navigation.openAgent({ agentId, serverId: host.id })} />}
          </View>
          <Ink style={{ fontSize: Math.max(17, content), lineHeight: Math.max(25, content * 1.5) }}>{item.question}</Ink>
        </View>}
        {item.review && <Review review={item.review} summary={item.summary} at={item.createdAt} />}
        {showSummary && <Ink style={{ fontSize: content, lineHeight: Math.round(content * 1.55) }}>{item.summary}</Ink>}
        {working && <Ink muted>Assigned to {item.owner || "Agent"} · {agentId?.slice(0, 8)}</Ink>}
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
        <View style={{ gap: 12, paddingTop: phone ? 16 : 24, borderTopWidth: 1, borderTopColor: tone.divider }}>
          {buttons}
          <RecordDetails item={item} extras={extras} />
        </View>
      </View>
    </ScrollView>
    {assigning && <Assignment item={item} actions={{ ...actions, disabled: disabled || !assignable,
      error: stale ? "This item changed. Cancel and review it."
        : !assignable ? "Assignment unavailable. Cancel and refresh." : actions.error }}
      note={draft} setNote={edit} close={() => { setAssigning(false); actions.clearError(); }}
      onSaved={() => { setDraft(""); setAssigning(false); advance(); }} />}
  </View>;
}
