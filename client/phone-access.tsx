import { useRpc } from "@getpaseo/plugin/client";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { View } from "react-native";
import { phoneRpc, type Access } from "../shared/phone";
import type { Project } from "../shared/dispatch";
import { Button, Field, Ink, Warning, row } from "./ui";

export function PhoneAccess({ projects }: { projects: Project[] }) {
  const call = useRpc(phoneRpc);
  const [open, show] = useState(false);
  const [fingerprint, setKey] = useState("");
  const [ids, select] = useState<string[]>([]);
  const [assignments, enable] = useState(false);
  const request = useMutation({
    mutationFn: call, retry: false, networkMode: "always",
    onSuccess({ access }) {
      setKey(access?.fingerprint ?? "");
      select(access?.projects ?? []);
      enable(access?.assignments ?? false);
    },
  });
  const previous = request.data?.access ?? null;
  function save(set: Access | null) {
    request.mutate({ previous, set }, { onSuccess: () => show(false) });
  }
  const pending = request.isPending;
  return <>
    <Button label="Phone access" icon="Smartphone" selected={open} disabled={pending}
      onPress={() => { if (!open) request.mutate({}); show(!open); }} />
    {open && <>
      {request.isError && <Warning message="Check phone access and retry." retry={() => request.mutate({})} />}
      {request.isSuccess && <>
        <Ink>Open /dispatch/ on your paired hub. Sign in with the master passkey and enter the phone fingerprint here.</Ink>
        <Field accessibilityLabel="Phone fingerprint" placeholder="Phone fingerprint" value={fingerprint}
          autoCorrect={false} onChangeText={text => setKey(text.toUpperCase().replace(/[\s-]/g, ""))} />
        <Ink muted>Allow this phone to read and edit selected projects, including history. Saving replaces any previous phone. Switchboard inbox sharing stays unchanged.</Ink>
        <View style={{ ...row, flexWrap: "wrap" }}>
          {projects.map(p => <Button key={p.id} label={p.name} selected={ids.includes(p.id)}
            icon={ids.includes(p.id) ? "Check" : "Plus"} onPress={() =>
              select(ids.includes(p.id) ? ids.filter(id => id !== p.id) : [...ids, p.id])} />)}
        </View>
        <Button label="Allow existing agent assignments" selected={assignments}
          icon={assignments ? "Check" : "Plus"} onPress={() => enable(!assignments)} />
        {assignments && <Ink muted>Assignments also require List tasks and Complete in Project access.</Ink>}
        <Button primary label="Authorize phone" disabled={!ids.length || !/^[0-9A-F]{20}$/.test(fingerprint)}
          onPress={() => save({ fingerprint, projects: ids, assignments })} />
        {previous && <Button label="Revoke phone" outlined onPress={() => save(null)} />}
      </>}
    </>}
  </>;
}
