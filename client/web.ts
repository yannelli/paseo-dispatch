import { Linking, Platform } from "react-native";
import { github } from "./board";

// This plugin typechecks without the DOM library. Declare only what this module uses.
type Key = {
  key: string; altKey: boolean; ctrlKey: boolean; metaKey: boolean; defaultPrevented: boolean;
  isComposing: boolean; repeat: boolean; preventDefault(): void;
  target: { tagName?: string; isContentEditable?: boolean } | null;
};
declare const window: {
  localStorage: { getItem(key: string): string | null };
  open(url: string, target: string, features: string): unknown;
  addEventListener(name: "keydown", listener: (e: Key) => void): void;
  removeEventListener(name: "keydown", listener: (e: Key) => void): void;
};

export function storedPreferences(): unknown {
  if (Platform.OS !== "web" || typeof window === "undefined") return;
  const raw = window.localStorage.getItem("@paseo:create-agent-preferences");
  return raw ? JSON.parse(raw) : undefined;
}

export function shortcuts(handle: (key: string) => boolean): (() => void) | undefined {
  if (Platform.OS !== "web" || typeof window === "undefined") return;
  const listener = (e: Key) => {
    if (e.defaultPrevented || e.isComposing || e.repeat || e.altKey || e.metaKey || e.ctrlKey) return;
    if (e.key !== "Escape" && (e.target?.isContentEditable ||
      ["INPUT", "TEXTAREA", "SELECT"].includes(e.target?.tagName ?? ""))) return;
    if (handle(e.key.toLowerCase())) e.preventDefault();
  };
  window.addEventListener("keydown", listener);
  return () => window.removeEventListener("keydown", listener);
}

export async function openExternal(url: string): Promise<void> {
  if (!github(url)) throw new Error("Invalid GitHub link");
  if (Platform.OS === "web") {
    window.open(url, "_blank", "noopener,noreferrer");
    return;
  }
  await Linking.openURL(url);
}
