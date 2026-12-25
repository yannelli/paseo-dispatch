// Supply only the Paseo host surface. The screen, settings forms and queries are the plugin's.
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { DispatchScreen } from "../client/screen";
export { FlatList, ScrollView, TextInput } from "react-native";

export const useRpc = rpc => input => window.rpc(rpc.name, input);
export const useSettings = settings => ({ status: "ready", values: settings.schema.parse({}), save() {} });
export const useProjects = () => [];
export const Icon = ({ name, size }) => <span aria-hidden style={{ width: size }}>
  {name === "SquareCheck" ? "☑" : name === "Square" ? "☐" : ""}
</span>;
export const ProjectIcon = Icon;
export const HtmlFrame = () => null;
export function Modal({ title, children }) {
  return <div role="dialog" aria-label={title} style={{ position: "fixed", inset: 0, overflow: "auto",
    background: "white", margin: "auto", maxWidth: 500, padding: 16 }}>
    <h2>{title}</h2>{children}
  </div>;
}
Modal.Content = ({ children }) => <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 12 }}>{children}</div>;

createRoot(document.querySelector("main")).render(<QueryClientProvider client={new QueryClient()}>
  <DispatchScreen host={{ id: "fixture" }} layout={{ platform: "web" }} params={{}}
    theme={{ colors: { surface0: "#ffffff", foreground: "#111111" } }} />
</QueryClientProvider>);
