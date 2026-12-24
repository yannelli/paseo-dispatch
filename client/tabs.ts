import { defineSettings } from "@getpaseo/plugin";
import { z } from "zod";
import type { Project } from "../shared/dispatch";

export const layouts = ["Adaptive", "Scroll", "More", "Stack"] as const;
const layout = z.enum(layouts);
export const tabSettings = defineSettings({
  id: "project-tabs", version: 1, scope: "device",
  schema: z.object({
    phone: layout.default("Adaptive"), desktop: layout.default("Adaptive"),
    project: z.string().nullable().default(null), pinned: z.array(z.string()).default([]),
  }),
});
export type Preferences = z.infer<typeof tabSettings.schema>;

export function projectTabs(projects: Project[], pinned: string[], selected: string | null,
  mode: Preferences["desktop"], space: number, sizes: Map<string, number>, gap: number) {
  const order = new Map(pinned.map((id, i) => [id, i]));
  const sorted = [...projects].sort((a, b) =>
    (order.get(a.id) ?? pinned.length) - (order.get(b.id) ?? pinned.length));
  const width = (p: Project) => sizes.get(p.id) ?? 112;
  const total = sorted.reduce((n, p) => n + gap + width(p), -gap);
  if (mode === "Stack" || mode === "Scroll" || total <= space) return { visible: sorted, overflow: false, gap };
  const spacing = mode === "Adaptive" ? 12 : gap;
  if (total - (gap - spacing) * (sorted.length - 1) <= space) {
    return { visible: sorted, overflow: false, gap: spacing };
  }
  // More replaces the settings control. The current project takes the first available slot.
  let left = space - 28;
  const active = sorted.find(p => p.id === selected);
  if (active) left -= width(active) + spacing;
  const visible = sorted.filter(p => {
    if (active === p) return true;
    if (left < width(p)) return false;
    left -= width(p) + spacing;
    return true;
  });
  return { visible, overflow: true, gap: spacing };
}
