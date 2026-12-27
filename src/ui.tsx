import React from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import { type Product, photo } from "./store";
export type Icon = React.ComponentProps<typeof Ionicons>["name"];
export const blue = "#0867DF",
  ink = "#131D30",
  muted = "#58677D";
export function Action({
  title,
  icon,
  onPress,
  disabled = false,
  soft = false,
}: {
  title: string;
  icon?: Icon;
  onPress: () => void;
  disabled?: boolean;
  soft?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        s.action,
        {
          backgroundColor: soft ? "#E7F0FF" : blue,
          opacity: disabled ? 0.48 : pressed ? 0.8 : 1,
        },
      ]}
    >
      {icon && <Ionicons name={icon} size={18} color={soft ? blue : "white"} />}
      <Text style={[s.strong, { color: soft ? blue : "white" }]}>{title}</Text>
    </Pressable>
  );
}
export function Circle({
  icon,
  onPress,
  label,
  red = false,
}: {
  icon: Icon;
  onPress: () => void;
  label: string;
  red?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={5}
      style={s.circle}
      onPress={onPress}
    >
      <Ionicons name={icon} size={21} color={red ? "#e52c57" : ink} />
    </Pressable>
  );
}
export function Panel({
  icon,
  title,
  detail,
  button,
  press,
}: {
  icon: Icon;
  title: string;
  detail: string;
  button?: string;
  press?: () => void;
}) {
  return (
    <View
      style={[
        s.box,
        { alignItems: "center", paddingVertical: 34, marginTop: 18 },
      ]}
    >
      <Ionicons name={icon} size={42} color={blue} />
      <Text style={s.head}>{title}</Text>
      <Text style={[s.body, { textAlign: "center" }]}>{detail}</Text>
      {button && press && <Action title={button} onPress={press} />}
    </View>
  );
}
export function Photo({ item }: { item: Product }) {
  const uri = photo(item);
  return (
    <View style={s.photo}>
      {uri ? (
        <Image
          source={{ uri }}
          style={StyleSheet.absoluteFill}
          transition={160}
          contentFit="cover"
          accessibilityLabel={item.title}
        />
      ) : (
        <Ionicons name="bag-handle-outline" size={40} color={blue} />
      )}
    </View>
  );
}
export function Loading() {
  return <ActivityIndicator style={{ margin: 22 }} size="large" color={blue} />;
}
export const s = StyleSheet.create({
  base: { flex: 1, backgroundColor: "#F6F8FB" },
  pad: { paddingHorizontal: 17, paddingBottom: 34, gap: 14 },
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  top: {
    height: 59,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
  },
  logo: {
    backgroundColor: blue,
    borderRadius: 13,
    width: 35,
    height: 35,
    alignItems: "center",
    justifyContent: "center",
  },
  title: { fontSize: 30, letterSpacing: -1.1, fontWeight: "800", color: ink },
  head: { fontSize: 21, letterSpacing: -0.6, fontWeight: "700", color: ink },
  strong: { fontWeight: "600", fontSize: 15, color: ink },
  body: { fontSize: 15, lineHeight: 22, color: muted },
  mini: { fontSize: 12, fontWeight: "500", color: muted },
  link: { fontSize: 15, fontWeight: "600", color: blue },
  tag: {
    fontSize: 11,
    color: "#074C9C",
    fontWeight: "700",
    letterSpacing: 1.4,
    textTransform: "uppercase",
  },
  circle: {
    width: 40,
    height: 40,
    borderRadius: 22,
    backgroundColor: "#ffffffee",
    justifyContent: "center",
    alignItems: "center",
  },
  search: {
    backgroundColor: "#E9EEF5",
    borderRadius: 17,
    height: 48,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
  },
  box: { backgroundColor: "white", borderRadius: 23, padding: 18, gap: 14 },
  action: {
    minHeight: 47,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 28,
    paddingHorizontal: 18,
    flexDirection: "row",
    gap: 8,
  },
  photo: {
    width: "100%",
    aspectRatio: 1,
    backgroundColor: "#e7eef6",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    borderRadius: 19,
  },
  hero: {
    overflow: "hidden",
    borderRadius: 28,
    backgroundColor: "#d6e9ff",
    minHeight: 267,
    justifyContent: "flex-start",
    alignItems: "flex-start",
    padding: 22,
    gap: 9,
  },
  chip: {
    paddingHorizontal: 15,
    paddingVertical: 12,
    backgroundColor: "white",
    borderRadius: 20,
    marginRight: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  card: {
    backgroundColor: "white",
    borderRadius: 20,
    overflow: "hidden",
    marginBottom: 14,
  },
  smallButton: {
    width: 33,
    height: 33,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#edf4ff",
  },
  tabs: {
    backgroundColor: "#fff",
    flexDirection: "row",
    paddingVertical: 7,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: "#dce3ee",
  },
  tab: { flex: 1, alignItems: "center", gap: 4, paddingVertical: 4 },
  divider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#D8DFE9",
    paddingVertical: 12,
  },
});
