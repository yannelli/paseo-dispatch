import type { PluginScreenProps } from "@getpaseo/plugin/client";
import { Icon, TextInput } from "@getpaseo/plugin/client/ui";
import { createContext, useContext, useState, type ReactNode, type Ref } from "react";
import { Pressable, Text, View, type TextInput as NativeInput, type TextInputProps, type TextStyle } from "react-native";

export const Host = createContext<PluginScreenProps | null>(null);

export function useUI() {
  const host = useContext(Host);
  if (!host) throw new Error("Missing Dispatch host");
  const { colors: c, fontSize: size } = host.theme;
  const phone = host.layout.compact || host.layout.platform !== "web";
  const sm = Math.max(14, size?.sm ?? 14);
  return { ...host, c, phone, sm, meta: Math.max(13, sm - 1), base: Math.max(15, size?.base ?? 16),
    lg: size?.lg ?? 20, content: size?.content ?? 16, hit: phone ? 44 : 34 };
}

export const row = { flexDirection: "row", alignItems: "center" } as const;
export const fill = { flex: 1, minWidth: 0, minHeight: 0 } as const;

export function Ink({ children, muted, lines, style, heading }: {
  children: ReactNode; muted?: boolean; lines?: number; style?: TextStyle; heading?: 1 | 2;
}) {
  const { c, sm } = useUI();
  return <Text accessibilityRole={heading ? "header" : undefined} aria-level={heading} numberOfLines={lines} style={[{
    fontSize: sm, color: muted ? c.foregroundMuted : c.foreground, fontVariant: ["tabular-nums"],
  }, style]}>{children}</Text>;
}

type ButtonProps = {
  label: string; icon?: string; leading?: ReactNode; iconOnly?: boolean; onPress: () => void;
  primary?: boolean; selected?: boolean; disabled?: boolean; outlined?: boolean;
  expand?: boolean; small?: boolean; tab?: boolean;
};

export function Button({ label, onPress, icon, leading, iconOnly, primary, disabled, outlined,
  selected, expand, small, tab }: ButtonProps) {
  const { c, hit, sm, meta } = useUI();
  const [focus, setFocus] = useState(false);
  const [hovered, setHovered] = useState(false);
  const color = primary ? c.accentForeground : c.foreground;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label}
      accessibilityState={{ disabled, selected }} disabled={disabled} onPress={onPress}
      onFocus={() => setFocus(true)} onBlur={() => setFocus(false)}
      onHoverIn={() => setHovered(true)} onHoverOut={() => setHovered(false)}
      style={({ pressed }) => ({
        ...row, justifyContent: "center", gap: 5, minHeight: hit, minWidth: iconOnly ? hit : undefined,
        flex: expand ? 1 : undefined, flexShrink: iconOnly ? 0 : 1, paddingHorizontal: iconOnly ? 0 : 8,
        borderRadius: tab ? 0 : 6, borderWidth: focus ? 2 : 1,
        ...(tab && { borderBottomWidth: 2, borderBottomColor: selected ? c.foreground : "transparent" }),
        borderColor: focus ? c.foreground : outlined ? c.border : "transparent",
        opacity: disabled ? 0.5 : pressed ? 0.75 : 1,
        backgroundColor: primary ? c.accent : selected && !tab ? c.surface2 : hovered ? c.surface1 : "transparent",
      })}>
      {leading}
      {icon && <Icon name={icon} size={iconOnly ? 17 : 15} color={color} />}
      {!iconOnly && <Ink lines={1} style={{ color, fontSize: small ? meta : sm, fontWeight: selected ? "600" : "500", flexShrink: 1 }}>{label}</Ink>}
    </Pressable>
  );
}

export function Field({ inputRef, ...props }: TextInputProps & { inputRef?: Ref<NativeInput> }) {
  const { c, hit, phone, sm, base } = useUI();
  const [focus, setFocus] = useState(false);
  return (
    <TextInput ref={inputRef} placeholderTextColor={c.foregroundMuted}
      onFocus={() => setFocus(true)} onBlur={() => setFocus(false)}
      style={{ minHeight: hit, color: c.foreground, fontSize: phone ? base : sm,
        paddingHorizontal: 10, paddingVertical: 7, minWidth: 0,
        borderRadius: 6, borderWidth: 1, backgroundColor: c.surface1,
        borderColor: focus ? c.foreground : c.border }} {...props} />
  );
}

export function Warning({ message, retry }: { message: string; retry?: () => void }) {
  const { c } = useUI();
  return <View accessibilityRole="alert" style={{ ...row, gap: 8, padding: 10 }}>
    <Icon name="AlertTriangle" color={c.statusDanger} size={16} />
    <Ink style={fill}>{message}</Ink>
    {retry && <Button label="Retry" outlined onPress={retry} />}
  </View>;
}
