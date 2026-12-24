import { queues, type Entry, type Ledger, type Queue } from "./board";
import { period } from "./brief";

function section(entry: Entry, queue: Queue, searching: boolean, now: Date): string {
  if (searching) return entry.item.status === "done" ? "Handled" : "Results";
  if (entry.event) return period(entry.event.at, now);
  if (queue !== "inbox") return queues[queue];
  return entry.item.status === "decision" ? "Decisions" : "Reviews";
}

export function grouping(entries: Entry[], queue: Queue, searching: boolean, counts: Ledger["counts"], now = new Date()) {
  const labels = entries.map(entry => section(entry, queue, searching, now));
  return labels.map((label, index) => ({
    heading: label !== labels[index - 1] ? label : null,
    ...(label !== labels[index - 1] && (label === "Decisions" || label === "Reviews") && {
      count: label === "Decisions" ? counts.decision : counts.inbox - counts.decision,
    }),
    last: label !== labels[index + 1],
  }));
}
