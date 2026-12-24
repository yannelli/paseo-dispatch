import { ScrollView } from "@getpaseo/plugin/client/ui";
import { useState } from "react";
import { View } from "react-native";
import type { Item } from "../shared/dispatch";
import { age, canAssign, github, labels, move, type Move } from "./board";
import { location, recommendation, subject } from "./brief";
import { Assignment, type Actions } from "./forms";
import { Button, Field, Ink, Warning, fill, row, useUI } from "./ui";
import { openExternal } from "./web";

type Props = {
  item: Item; project: string; actions: Actions; width: number; advance: () => void;
  patchStale: boolean; pin: () => void;
  back?: () => void; assigning: boolean; setAssigning: (open: boolean) => void;
};

export function Details({ item, project, actions, width, advance, back, patchStale, pin, assigning, setAssigning }: Props) {
  const { c, meta, lg, content, phone, host, navigation } = useUI();
  const [draft, setDraft] = useState("");
  const [revision, setRevision] = useState(item.revision);
  const [linkFailed, setLinkFailed] = useState(false);
  const [showSource, setShowSource] = useState(false);
  const stale = (draft.length > 0 || assigning) && revision !== item.revision;
  const disabled = actions.disabled || stale;
  const assignable = canAssign(item, patchStale);
  const working = item.status === "working";
  const settled = item.status === "done";
  const padding = phone ? 16 : width < 600 ? 24 : 32;
  const { agentId, url } = item;
  const title = subject(item.title);
  const advice = item.review && recommendation(item.summary);
  const history = item.history.filter((event, index) => index !== item.history.length - 1 ||
    (event.text !== item.summary && event.text !== item.question));
  const wide = width >= 960;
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
  const facts = <View style={{ gap: 12, width: wide ? 224 : undefined }}>
    {[
      ["Status", labels[item.status]],
      ["Owner", item.owner || (item.status === "todo" ? "You" : "—")],
      ["Created", new Date(item.createdAt).toLocaleDateString()],
      ["Updated", new Date(item.updatedAt).toLocaleString()],
    ].map(([label, value]) => <View key={label} style={{ ...row, gap: 12 }}>
      <Ink muted style={{ fontSize: meta }}>{label}</Ink>
      <Ink style={{ flex: 1, fontSize: meta, textAlign: "right" }}>{value}</Ink>
    </View>)}
  </View>;
  const mine = item.status === "todo";
  return <View style={fill}>
    {back && <View style={{ ...row, paddingHorizontal: 8 }}>
      <Button label="Back to list" icon="ChevronLeft" onPress={back} disabled={actions.pending} />
    </View>}
    <ScrollView style={fill} keyboardShouldPersistTaps="handled" contentContainerStyle={{
      padding, gap: 32, flexDirection: wide ? "row" : "column", alignItems: "flex-start",
    }}>
      <View style={{ width: "100%", maxWidth: 680, flexShrink: 1, gap: 18 }}>
        <View style={{ gap: 6 }}>
          <View style={{ ...row, gap: 8 }}>
            <Ink muted style={{ flex: 1, fontSize: meta }}>{location(item, project)}  ·  {age(item.updatedAt)}</Ink>
            {github(url) && <Button label="GitHub" small icon="ExternalLink" onPress={open} />}
          </View>
          {linkFailed && <Warning message="Couldn’t open GitHub." retry={open} />}
          <Ink style={{ fontSize: Math.max(lg, content + 4), fontWeight: "600" }}>{title}</Ink>
          {item.status === "decision" && <Ink style={{ color: c.statusWarning, fontWeight: "600" }}>
            {item.reason === "risk" ? "Risk needs review" : "Needs clarification"}
          </Ink>}
          {item.question && <Ink style={{ fontSize: content, lineHeight: Math.round(content * 1.5) }}>{item.question}</Ink>}
        </View>
        {!settled && <View style={{ gap: 6 }}>
          <View style={{ ...row, borderWidth: 1, borderColor: c.border, borderRadius: 7, padding: 2 }}>
            <Button label="Mine" icon="UserRound" expand small selected={mine} disabled={disabled || mine}
              onPress={() => change("todo")} />
            <Button label="Agent" icon="Bot" expand small selected={working}
              disabled={disabled || !assignable} onPress={start} />
            <Button label="Watch" icon="Clock" expand small selected={item.status === "watching"}
              disabled={disabled || item.status === "watching"} onPress={() => change("watching")} />
          </View>
          {working && <Ink muted style={{ fontSize: meta }}>Choose Mine to reassign. This won’t stop the agent.</Ink>}
          {item.source === "patch" && patchStale &&
            <Ink style={{ fontSize: meta, color: c.statusWarning }}>Waiting for a current Patch report to assign.</Ink>}
        </View>}
        {agentId && navigation && <Button label="Open agent" icon="ArrowUpRight" outlined
          onPress={() => navigation.openAgent({ agentId, serverId: host.id })} />}
        {item.review ? <Review review={item.review} summary={item.summary} advice={advice} />
          : !!item.summary && item.summary !== item.question && item.summary !== item.title &&
            <Ink style={{ fontSize: content, lineHeight: Math.round(content * 1.5) }}>{item.summary}</Ink>}
        {!item.ref && title !== item.title && <Ink>{item.title}</Ink>}
        {!wide && !item.ref && facts}
        {!settled && <View style={{ gap: 8 }}>
          <Ink style={{ fontWeight: "600" }}>{item.status === "decision" ? "Your answer" : "Note"}</Ink>
          <Field value={draft} onChangeText={edit} maxLength={240} editable={!actions.pending}
            accessibilityLabel="Note" placeholder="Reply or add a next step" />
          <View style={{ ...row, gap: 8 }}>
            <Ink muted style={{ flex: 1, fontSize: meta }}>{draft ? `${draft.length}/240` : "Attach to an action or save here."}</Ink>
            <Button label="Save note" outlined disabled={disabled || !draft.trim()}
              onPress={() => actions.save({ action: "note", id: item.id, revision: item.revision,
                note: draft.trim() }, () => setDraft(""))} />
          </View>
        </View>}
        {item.ref && <View style={{ gap: 12 }}>
          <Button label={showSource ? "Hide source" : "Source details"} icon={showSource ? "ChevronUp" : "ChevronDown"}
            onPress={() => setShowSource(!showSource)} />
          {showSource && <>
            <Ink muted>{item.ref}</Ink>
            <Ink>{item.title}</Ink>
            {!wide && facts}
          </>}
        </View>}
        {!!history.length && <View>
          <Ink style={{ fontWeight: "600", marginBottom: 8 }}>History</Ink>
          {history.sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).map((event, index) =>
            <View key={event.at + index} style={{ gap: 4, paddingVertical: 10, borderTopWidth: 1, borderColor: c.border }}>
              <View style={{ ...row, gap: 8 }}>
                <Ink style={{ flex: 1, fontWeight: "500" }}>{event.actor}</Ink>
                <Ink style={{ fontSize: meta }} muted>{new Date(event.at).toLocaleString()}</Ink>
              </View>
              <Ink>{event.text}</Ink>
            </View>)}
        </View>}
      </View>
      {wide && facts}
    </ScrollView>
    {stale && <Warning message="This item changed. Review it before saving." retry={() => setRevision(item.revision)} />}
    {actions.error && !assigning && <Warning message={actions.error} />}
    <View style={{ ...row, gap: 8, minHeight: phone ? 64 : 56, paddingHorizontal: padding,
      paddingVertical: 8, borderTopWidth: 1, borderColor: c.border }}>
      {settled ? <Button primary label="Reopen" icon="RotateCcw" disabled={disabled}
        onPress={() => change(item.kind === "todo" ? "todo" : "inbox")} />
        : <>
          {assignable && <Button primary label={item.question ? "Reply & assign" : "Assign"} icon="Send" disabled={disabled} onPress={start} />}
          <Button outlined label="Mark handled" icon="Check" disabled={disabled} onPress={() => change("done")} />
        </>}
      {actions.pending && <Ink muted style={{ fontSize: meta }}>Saving…</Ink>}
    </View>
    {assigning && <Assignment item={item} actions={{ ...actions, disabled,
      error: stale ? "This item changed. Cancel and review it." : actions.error }}
      note={draft} setNote={edit} close={() => { setAssigning(false); actions.clearError(); }}
      onSaved={() => { setDraft(""); setAssigning(false); advance(); }} />}
  </View>;
}

function Review({ review, summary, advice }: {
  review: NonNullable<Item["review"]>; summary: string; advice?: string | null;
}) {
  const [expanded, expand] = useState(false);
  const { c, meta } = useUI();
  const { author, head, change, risks } = review;
  return <View style={{ gap: 8 }}>
    <Ink style={{ fontWeight: "600", fontSize: Math.max(16, meta + 3) }}>{advice || summary}</Ink>
    {(!advice || expanded) && !!change && <Ink>{change}</Ink>}
    {expanded && advice && <Ink>{summary}</Ink>}
    {!!risks.length && <Ink style={{ fontWeight: "600", marginTop: 6 }}>{expanded && risks.length > 1 ? "Risks" : "Risk"}</Ink>}
    {risks.slice(0, expanded ? risks.length : 1).map((risk, index) =>
      <View key={index} style={{ flexDirection: "row", gap: 10, paddingTop: 8,
        borderTopWidth: 1, borderColor: c.border }}>
        {expanded && <Ink muted>{index + 1}</Ink>}<Ink style={{ flex: 1 }}>{risk}</Ink>
      </View>)}
    {expanded && <Ink muted style={{ fontSize: meta }}>{[author, head.slice(0, 8)].filter(Boolean).join("  ·  ")}</Ink>}
    <Button label={expanded ? "Hide review" : risks.length > 1 ? `Show all ${risks.length} risks` : "Show review"}
      icon={expanded ? "ChevronUp" : "ChevronDown"} outlined onPress={() => expand(!expanded)} />
  </View>;
}
