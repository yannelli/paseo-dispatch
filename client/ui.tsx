import type { PluginScreenProps } from "@getpaseo/plugin/client";
import { palette } from "./symbols";
import { Icon, TextInput } from "@getpaseo/plugin/client/ui";
import { createContext, useContext, useState, type ReactNode, type Ref } from "react";
import { Pressable, Text, View, type TextInput as NativeInput, type TextInputProps, type TextStyle } from "react-native";

export const Frame = createContext({ gutter: 16, compact: true, split: false });
export const Host = createContext<PluginScreenProps | null>(null);

export function useUI() {
  const host = useContext(Host);
  if (!host) throw new Error("Missing Dispatch host");
  const { colors: c, fontSize: size } = host.theme;
  const frame = useContext(Frame);
  const phone = frame.compact || host.layout.platform !== "web";
  const sm = Math.max(14, size?.sm ?? 14);
  return { ...host, ...frame, c, tone: palette(c.surface0), phone, sm, meta: Math.max(13, sm - 1), base: Math.max(16, size?.base ?? 16),
    lg: size?.lg ?? 20, content: size?.content ?? 16, hit: phone ? 44 : 36 };
}

export const row = { flexDirection: "row", alignItems: "center" } as const;
export const fill = { flex: 1, minWidth: 0, minHeight: 0 } as const;

export function Ink({ children, muted, lines, style, heading }: {
  children: ReactNode; muted?: boolean; lines?: number; style?: TextStyle; heading?: 1 | 2;
}) {
  const { sm, tone } = useUI();
  return <Text accessibilityRole={heading ? "header" : undefined} aria-level={heading} numberOfLines={lines} style={[{
    fontSize: sm, color: muted ? tone.muted : tone.selectedInk, fontVariant: ["tabular-nums"],
  }, style]}>{children}</Text>;
}

type ButtonProps = {
  label: string; icon?: string; leading?: ReactNode; iconOnly?: boolean; onPress: () => void;
  primary?: boolean; selected?: boolean; disabled?: boolean; outlined?: boolean;
  expand?: boolean; small?: boolean; tonal?: boolean; link?: boolean;
};

export function Button({ label, onPress, icon, leading, iconOnly, primary, disabled, outlined,
  selected, expand, small, tonal, link }: ButtonProps) {
  const { tone, hit, sm, meta } = useUI();
  const [focus, setFocus] = useState(false);
  const [hovered, setHovered] = useState(false);
  const color = primary ? tone.onPrimary : selected || tonal ? tone.selectedInk : link ? tone.muted : tone.primary;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label}
      accessibilityState={{ disabled, selected }} disabled={disabled} onPress={onPress}
      onFocus={() => setFocus(true)} onBlur={() => setFocus(false)}
      onHoverIn={() => setHovered(true)} onHoverOut={() => setHovered(false)}
      style={({ pressed }) => ({
        ...row, justifyContent: "center", gap: small ? 4 : 8, minHeight: primary ? Math.max(hit, 40) : hit,
        minWidth: iconOnly ? hit : undefined, flex: expand ? 1 : undefined, flexShrink: iconOnly ? 0 : 1,
        paddingHorizontal: iconOnly || link ? 0 : small ? 8 : 12,
        borderRadius: iconOnly && primary ? 12 : 8, borderWidth: 1,
        borderColor: focus ? tone.primary : outlined ? tone.outline : "transparent",
        opacity: disabled ? 0.48 : pressed ? 0.72 : hovered && primary ? 0.88 : 1,
        backgroundColor: primary ? tone.primary : selected || tonal ? tone.selected : hovered ? tone.field : "transparent",
      })}>
      {leading}
      {icon && <Icon name={icon} size={iconOnly ? 20 : small ? 16 : 18} color={color} />}
      {!iconOnly && <Ink lines={1} style={{ color, fontSize: small ? meta : sm, fontWeight: selected || primary || tonal ? "600" : "500", flexShrink: 1 }}>{label}</Ink>}
    </Pressable>
  );
}

export function Field({ inputRef, ...props }: TextInputProps & { inputRef?: Ref<NativeInput> }) {
  const { c, tone, hit, phone, sm, base } = useUI();
  const [focus, setFocus] = useState(false);
  return (
    <TextInput ref={inputRef} placeholderTextColor={tone.muted}
      onFocus={() => setFocus(true)} onBlur={() => setFocus(false)}
      style={{ minHeight: hit, color: c.foreground, fontSize: phone ? base : sm,
        paddingHorizontal: 14, paddingVertical: 10, minWidth: 0,
        borderRadius: 8, borderWidth: 1, backgroundColor: tone.subtle,
        borderColor: focus ? tone.primary : tone.divider }} {...props} />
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
