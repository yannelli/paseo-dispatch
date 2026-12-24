import type { PluginProjectSnapshot, PluginTheme } from "@getpaseo/plugin";
import type { Item, Project } from "../shared/dispatch";
import type { Preset } from "../shared/visuals";

type Colors = PluginTheme["colors"];

const hues = {
  blue: ["#2563B9", "#80B6FF"], purple: ["#7545B9", "#BE9AF9"],
  teal: ["#087C77", "#55D0BA"], orange: ["#B15417", "#FBA467"],
  pink: ["#AC3E76", "#F497C5"],
} as const;
type Tone = keyof typeof hues | "foregroundMuted" | "statusWarning" | "statusSuccess" | "statusDanger";
export type SymbolSpec = { name: string; label: string; tone: Tone };

export const symbols = {
  code: { name: "CodeXml", label: "Code", tone: "blue" },
  review: { name: "GitPullRequest", label: "Reviews", tone: "purple" },
  server: { name: "Server", label: "Server", tone: "teal" },
  app: { name: "Smartphone", label: "App", tone: "orange" },
  web: { name: "Globe", label: "Web", tone: "blue" },
  data: { name: "Database", label: "Data", tone: "pink" },
  bot: { name: "Bot", label: "Bot", tone: "teal" },
  package: { name: "Package", label: "Package", tone: "purple" },
  bug: { name: "Bug", label: "Bug", tone: "orange" },
  feature: { name: "Puzzle", label: "Feature", tone: "purple" },
  maintenance: { name: "Wrench", label: "Maintenance", tone: "blue" },
  security: { name: "Shield", label: "Security", tone: "orange" },
  design: { name: "Palette", label: "Design", tone: "pink" },
  docs: { name: "BookOpen", label: "Docs", tone: "teal" },
  tests: { name: "FlaskConical", label: "Tests", tone: "purple" },
  infrastructure: { name: "Network", label: "Infrastructure", tone: "blue" },
  research: { name: "Search", label: "Research", tone: "teal" },
} satisfies Record<Preset, SymbolSpec>;

export const statuses = {
  inbox: { name: "Inbox", label: "Review", tone: "blue" },
  todo: { name: "ListTodo", label: "Task", tone: "blue" },
  working: { name: "Bot", label: "Working", tone: "teal" },
  watching: { name: "Clock", label: "Watching", tone: "foregroundMuted" },
  decision: { name: "CircleHelp", label: "Needs clarification", tone: "statusWarning" },
  done: { name: "CheckCheck", label: "Handled", tone: "statusSuccess" },
} satisfies Record<Item["status"], SymbolSpec>;

export const kinds = {
  pr: { ...symbols.review, label: "PR" },
  issue: { name: "CircleDot", label: "Issue", tone: "orange" },
  discussion: { name: "MessagesSquare", label: "Discussion", tone: "blue" },
  message: { name: "MessageSquare", label: "Message", tone: "teal" },
  todo: statuses.todo,
} satisfies Record<Item["kind"], SymbolSpec>;

export const priorities = {
  high: { name: "ChevronsUp", label: "High", tone: "orange" },
  normal: { name: "Minus", label: "Normal", tone: "foregroundMuted" },
  low: { name: "ChevronsDown", label: "Low", tone: "blue" },
} satisfies Record<NonNullable<Item["priority"]>, SymbolSpec>;

export function stateSymbol(item: Item): SymbolSpec {
  if (item.status === "decision" && item.reason === "risk") {
    return { name: "AlertTriangle", label: "Risk", tone: "statusDanger" };
  }
  return statuses[item.status];
}

export function rowSymbol(item: Item, outcome: string | null): SymbolSpec {
  if (outcome === "Merged") return { name: "GitMerge", label: outcome, tone: "statusSuccess" };
  if (outcome === "Closed") return { name: "CircleX", label: outcome, tone: "foregroundMuted" };
  if (outcome || item.status === "inbox" || item.status === "todo") return kinds[item.kind];
  return stateSymbol(item);
}

function luminance(color: string): number {
  const [r, g, b] = [1, 3, 5].map(i => {
    const value = parseInt(color.slice(i, i + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

// Keep ink, project marks and status colours from the host. These are the tonal layers
// between the surrounding canvas, grouped rows and the active conversation.
const light = {
  canvas: "#F1F5FB", paper: "#FFFFFF", field: "#E4EBF5", subtle: "#F2F6FC",
  selected: "#D3E4FF", selectedInk: "#062E6F", primary: "#0B57D0", onPrimary: "#FFFFFF",
  divider: "#D9E1ED", outline: "#BAC5D5", muted: "#536174",
  amber: "#935000", danger: "#FFE3DE", red: "#AE271D",
};
const dark: typeof light = {
  canvas: "#11151B", paper: "#1D222A", field: "#282F39", subtle: "#262D36",
  selected: "#203F68", selectedInk: "#D5E6FF", primary: "#A5C8FF", onPrimary: "#062E6F",
  divider: "#333E4C", outline: "#536073", muted: "#AEBACB",
  amber: "#FDC674", danger: "#542A2B", red: "#FFB3AA",
};

export function palette(surface: string): typeof light {
  return luminance(surface) < 0.18 ? dark : light;
}

export function tint(tone: Tone, c: Colors): string {
  if (tone === "foregroundMuted" || tone === "statusWarning" || tone === "statusSuccess" || tone === "statusDanger") return c[tone];
  return hues[tone][luminance(c.surface0) < 0.18 ? 1 : 0];
}

export function backing(color: string, surface: string): string | undefined {
  const ink = luminance(color);
  const bg = luminance(surface);
  if ((Math.max(ink, bg) + 0.05) / (Math.min(ink, bg) + 0.05) >= 3) return;
  return ink < 0.18 ? "#FFFFFF" : "#151617";
}

export function matchingProjects(project: Project, hostId: string) {
  return {
    hosts: [hostId],
    where: (p: PluginProjectSnapshot) => p.hostId === hostId && project.roots.includes(p.rootPath) &&
      (!project.agentIcon || !!p.iconRevision),
    orderBy: (a: PluginProjectSnapshot, b: PluginProjectSnapshot) =>
      Number(!!b.iconRevision) - Number(!!a.iconRevision) ||
      project.roots.indexOf(a.rootPath) - project.roots.indexOf(b.rootPath),
  };
}
