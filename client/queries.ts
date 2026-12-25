import { useRpc } from "@getpaseo/plugin/client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef } from "react";
import { boardRpc, candidatesRpc, changeRpc, type Board, type Change } from "../shared/dispatch";

export type Save = (change: Change, onSaved: (board: Board) => void) => void;

export function useDispatch(hostId: string) {
  const read = useRpc(boardRpc);
  const write = useRpc(changeRpc);
  const client = useQueryClient();
  const queryKey = ["dispatch", hostId, "board"];
  const board = useQuery({
    queryKey, queryFn: () => read({}), retry: false,
    refetchInterval: 5_000, refetchIntervalInBackground: false,
    placeholderData: undefined,
  });
  const pending = useRef(false);
  const mutation = useMutation({
    mutationFn: write,
    retry: false,
    // Never queue a handoff for automatic replay on reconnect.
    networkMode: "always",
    onSuccess: async data => {
      await client.cancelQueries({ queryKey });
      client.setQueryData(queryKey, data);
    },
    onError: error => {
      console.error("Dispatch change failed", error);
      void client.invalidateQueries({ queryKey });
    },
    onSettled: () => { pending.current = false; },
  });
  const save: Save = (change, onSaved) => {
    if (pending.current || board.isError || board.isPaused) return;
    pending.current = true;
    mutation.mutate(change, { onSuccess: onSaved });
  };
  const error = mutation.isError ? failure(mutation.variables) : null;
  return {
    board, save, error, clearError: mutation.reset, pending: mutation.isPending,
    disabled: mutation.isPending || board.isError || board.isPaused,
  };
}

function failure(change: Change): string {
  switch (change.action) {
    case "projectAccess":
    case "agentTools": return "Couldn’t change access. Check the latest settings.";
    case "projectIcon": return "Couldn’t save icon. Reopen to retry.";
    case "project": return "Couldn’t add project. Check the folder and name.";
    case "create": return "Couldn’t add task. Check Tasks before retrying.";
    case "assign": return "Assignment unconfirmed. Check the item before retrying.";
    default: return "Couldn’t save. Review the latest changes and try again.";
  }
}

// Only the open assignment picker mounts this hook.
export function useCandidates(hostId: string, projectId: string) {
  const candidates = useRpc(candidatesRpc);
  return useQuery({
    queryKey: ["dispatch", hostId, "candidates", projectId],
    queryFn: () => candidates({ projectId }), retry: false, gcTime: 0,
    placeholderData: undefined,
  });
}
