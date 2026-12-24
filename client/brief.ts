import type { Item } from "../shared/dispatch";

const prefix = /^(?:feat|fix|chore|build|docs?|perf|refactor|style|test|hotfix)(?:\([^)]+\))?!?:\s*/i;
const maxLength = 42;

// Only the display label is shortened. Details and search retain the source text.
export function subject(title: string): string {
  if (title.length <= maxLength && !prefix.test(title)) return title;
  const plain = title.replace(prefix, "").replace(/`/g, "").trim() || title;
  let label = plain.replace(/\.$/, "").replace(/^(load|add|fix|remove|update|show|hide) the /i, "$1 ");
  if (label.length > maxLength) {
    const [topic] = label.split(/[:;,]\s+|\s+[—–|]\s+|\s+(?:and|so that|in order to|instead of|without)\s+/i);
    if (topic.includes(" ") && topic.length >= 10) label = topic;
    label = label.replace(/(\w+ly) from .+/i, "$1").replace(/^(\w+\(\)) returns [\[{].+/, "$1 return format");
  }
  if (label.length > maxLength) {
    const words = label.split(/\s+/);
    while (words.length > 1 && words.join(" ").length > maxLength - 1) words.pop();
    while (words.length > 1 && /^(?:a|an|and|at|by|for|from|in|of|on|or|the|to|with)$/i.test(words[words.length - 1])) words.pop();
    label = Array.from(words.join(" ")).slice(0, maxLength - 1).join("") + "…";
  }
  return /^[a-z]+[A-Z]|^[\w.]+\(/.test(label) ? label : label.charAt(0).toUpperCase() + label.slice(1);
}

export function location(item: Item, project: string): string {
  if (!item.ref) return project;
  const [repo, number] = item.ref.replace(/^yannelli\//, "").split("#");
  const kind = item.kind === "pr" ? "PR" : item.kind === "issue" ? "Issue" : "Discussion";
  return number ? `${repo} · ${kind} #${number}` : repo;
}

export function recommendation(call: string): string | null {
  switch (call.split(".")[0].trim().toLowerCase()) {
    case "merge": return "Patch suggests merging";
    case "wait": return "Patch suggests waiting";
    case "request changes": return "Patch suggests changes";
    case "close": return "Patch suggests closing";
    default: return null;
  }
}

export function period(timestamp: string, now = new Date()): string {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const at = Date.parse(timestamp);
  if (at >= today.getTime()) return "Today";
  today.setDate(today.getDate() - 6);
  return at >= today.getTime() ? "Past 7 days" : "Earlier";
}

export function activity(event: Item["history"][number]): string {
  const { actor, text } = event;
  if (actor === "Patch") {
    if (text === "merged") return "Merged";
    if (text === "closed") return "Closed";
    return recommendation(text) ?? (text === "Review pending" ? text : "Patch updated");
  }
  switch (text) {
    case "Moved to done": return `${actor} · Handled`;
    case "Moved to watching": return `${actor} · Watching`;
    case "Moved to todo": return `${actor} · In tasks`;
    case "Moved to inbox": return `${actor} · In inbox`;
    default: return `${actor} · ${text.split(/\.\s+/)[0]}`;
  }
}
