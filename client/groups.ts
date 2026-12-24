import { queues, type Entry, type Ledger, type Queue } from "./board";
import { period } from "./brief";

function section(entry: Entry, queue: Queue, searching: boolean, counts: Ledger["counts"], now: Date): string {
  if (searching) return entry.item.status === "done" ? "Handled" : "Results";
  if (entry.event) return period(entry.event.at, now);
  if (queue !== "inbox") return queues[queue];
  if (entry.item.status === "decision") return `${counts.decision} decision${counts.decision === 1 ? "" : "s"}`;
  return `${counts.inbox - counts.decision} to review`;
}

export function grouping(entries: Entry[], queue: Queue, searching: boolean, counts: Ledger["counts"], now = new Date()) {
  const labels = entries.map(entry => section(entry, queue, searching, counts, now));
  return labels.map((label, index) => ({
    heading: label !== labels[index - 1] ? label : null,
    last: label !== labels[index + 1],
  }));
}
