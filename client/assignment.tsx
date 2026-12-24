import { Icon } from "@getpaseo/plugin/client/ui";
import { useRpc } from "@getpaseo/plugin/client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Pressable, View } from "react-native";
import type { Candidate, Item } from "../shared/dispatch";
import { harnessesRpc, type Launch } from "../shared/launch";
import { assign } from "./board";
import { subject } from "./brief";
import { Form, type Actions } from "./forms";
import { preferences, selection } from "./launch";
import { useCandidates } from "./queries";
import { Button, Field, Ink, Warning, fill, row, useUI } from "./ui";
import { storedPreferences } from "./web";

type Props = {
  item: Item; note: string; actions: Actions; close: () => void;
  onSaved: () => void; setNote: (value: string) => void;
};

const labels = { provider: "Harness", model: "Model", thinkingOptionId: "Effort", modeId: "Permissions" };

function recipient(agent: Candidate): string {
  return agent.id === "new" ? agent.name : `${agent.id.slice(0, 8)} · ${agent.name}`;
}

export function Assignment({ item, note, actions, close, onSaved, setNote }: Props) {
  const { host, tone } = useUI();
  const candidates = useCandidates(host.id, item.projectId);
  const [chosen, choose] = useState<string | null>(null);
  const [filter, setFilter] = useState("");
  const [field, edit] = useState<keyof Launch>();
  const [reset, resetDefaults] = useState(false);
  const [picks, pick] = useState<Partial<Launch>>({});
  const client = useQueryClient();
  const load = useRpc(harnessesRpc);
  const catalog = useQuery({
    queryKey: ["dispatch", host.id, "harnesses", item.projectId], enabled: chosen === "new",
    queryFn: async () => ({
      list: await load({ projectId: item.projectId }),
      // Paseo 0.21.6 keeps New Agent choices on the device, not in the provider snapshot.
      saved: preferences.parse(client.getQueryData(["form-preferences"]) ?? storedPreferences() ?? {}),
    }), retry: false, gcTime: 0, refetchOnWindowFocus: false,
  });
  const replacing = item.status === "working";
  const available = (candidates.data ?? []).filter(a => !replacing || a.id !== item.agentId);
  const selected = available.find(a => a.id === chosen);
  const fresh = chosen === "new";
  const list = catalog.data?.list ?? [];
  const { harness, model, effort, mode, launch } = selection(list, reset ? {} : catalog.data?.saved ?? {}, picks);
  const fields = {
    provider: { options: list, value: harness },
    model: { options: harness?.models ?? [], value: model },
    thinkingOptionId: { options: model?.efforts ?? [], value: effort },
    modeId: { options: harness?.modes ?? [], value: mode },
  };
  function show(key?: keyof Launch) { edit(key); setFilter(""); }
  function change(key: keyof Launch, value: string) {
    if (key === "provider") pick({ provider: value });
    else if (key === "model") pick({ ...picks, model: value, thinkingOptionId: undefined });
    else pick({ ...picks, [key]: value });
    show();
  }
  const ready = selected && !actions.disabled && candidates.isSuccess && candidates.fetchStatus === "idle" &&
    (!fresh || (launch && catalog.isSuccess && catalog.fetchStatus === "idle"));
  const matches = (name: string) => name.toLowerCase().includes(filter.trim().toLowerCase());
  const visible = available.filter(a => matches(a.name) || matches(a.id));
  const options = field ? fields[field].options.filter(o => matches(o.label + " " + o.id)) : [];
  const find = (label: string) => <Field accessibilityLabel={label} placeholder={label}
    autoCapitalize="none" value={filter} onChangeText={setFilter} />;
  return <Form title={field ? labels[field] : replacing ? "Reassign to agent" : "Assign to agent"} actions={actions} close={close}>
    {field ? <>
      <Button label="Back" icon="ArrowLeft" onPress={() => show()} />
      {fields[field].options.length > 6 && find("Find " + labels[field].toLowerCase())}
      {!options.length && <Ink muted>No matches</Ink>}
      <View>{options.map(o => <Pressable key={o.id} accessibilityRole="button" accessibilityLabel={o.label}
        onPress={() => change(field, o.id)} style={{ ...row, gap: 8, minHeight: 48, paddingVertical: 8 }}>
        <View style={fill}><Ink>{o.label}</Ink>
          {field === "model" && o.label !== o.id && <Ink muted>{o.id}</Ink>}</View>
        {fields[field].value?.id === o.id && <Icon name="Check" size={18} color={tone.primary} />}
      </Pressable>)}</View>
    </> : <>
      <Ink lines={2} style={{ fontWeight: "600" }}>{subject(item.title)}</Ink>
      {replacing && <View style={{ gap: 4 }}>
        <Ink>From {item.owner || "Agent"} · {item.agentId?.slice(0, 8)}</Ink>
        <Ink muted>Reassigning won’t stop a running agent.</Ink>
      </View>}
      {candidates.isError || candidates.isPaused
        ? <Warning message="Couldn’t load agents." retry={() => void candidates.refetch()} />
        : candidates.isFetching ? <Ink muted>Loading agents…</Ink>
        : !available.length ? <Ink muted>No eligible agents for this project.</Ink>
        : !selected ? <>
          {available.length > 6 && find("Find agent")}
          {!visible.length && <Ink muted>No matching agents.</Ink>}
          <View>{visible.map(a => <Button key={a.id} label={a.id === "new" ? a.name : recipient(a) + " · " + a.status}
            icon={a.id === "new" ? "Plus" : "Bot"} disabled={actions.pending}
            onPress={() => { choose(a.id); setFilter(""); }} />)}</View>
        </> : <>
          <Button icon="ChevronLeft" label={recipient(selected)} disabled={actions.pending} onPress={() => choose(null)} />
          {fresh && (catalog.isError || catalog.isPaused
            ? <Warning message="Check agent settings." retry={() => void catalog.refetch()} />
            : !catalog.data ? <Ink muted>Loading settings…</Ink>
            : !list.length ? <Warning message="No available harness with Dispatch tools." /> : <View>
              {(Object.keys(labels) as (keyof Launch)[]).map(key => {
                const { options, value } = fields[key];
                const managed = key === "modeId" && harness && !options.length;
                const label = value?.label ?? (managed ? "Managed by " + harness.label : options.length ? "Choose" : "Unavailable");
                return <Pressable key={key} accessibilityRole="button" accessibilityLabel={labels[key] + ": " + label}
                  disabled={!options.length || actions.pending} onPress={() => show(key)}
                  style={{ ...row, minHeight: 44, gap: 8, borderBottomWidth: 1, borderColor: tone.divider }}>
                  <Ink muted>{labels[key]}</Ink><Ink style={{ ...fill, textAlign: "right" }}>{label}</Ink>
                  {!!options.length && <Icon name="ChevronRight" size={16} color={tone.muted} />}
                </Pressable>;
              })}
              {!launch && <><Warning message="Saved settings unavailable. Choose again." />
                <Button label="Use harness defaults" onPress={() => { resetDefaults(true); pick({ provider: harness?.id }); }} /></>}
            </View>)}
          <Field accessibilityLabel="Assignment note" placeholder="Add instructions" maxLength={240}
            value={note} editable={!actions.pending} onChangeText={setNote} />
        </>}
      {actions.error && <Warning message={actions.error} />}
      <View style={row}>
        <Button label="Cancel" disabled={actions.pending} onPress={close} />
        <Button primary expand label={actions.pending ? "Assigning…" : replacing ? "Reassign" : "Assign"} icon="Send" disabled={!ready}
          onPress={() => { if (ready) actions.save(assign(item, selected.id, note, fresh ? launch : undefined), onSaved); }} />
      </View>
    </>}
  </Form>;
}
