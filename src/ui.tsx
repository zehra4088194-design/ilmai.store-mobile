import React from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  Platform,
} from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { type Product, photo } from "./store";
export type Icon = React.ComponentProps<typeof Ionicons>["name"];
export const blue = "#175BDB",
  ink = "#111729",
  muted = "#5C677D",
  paper = "#F8F9FC";
const hairline = StyleSheet.hairlineWidth;

export function Wordmark({ home }: { home: () => void }) {
  return (
    <Pressable
      accessibilityLabel="IlmAI Store home"
      accessibilityRole="button"
      onPress={home}
      style={s.row}
    >
      <LinearGradient
        start={{ x: 0, y: 0 }}
        end={{ x: 0.8, y: 1 }}
        colors={["#508CFF", "#175BEB", "#1338AB"]}
        style={s.logo}
      >
        <Ionicons name="bag-handle" size={23} color="white" />
        <Text
          style={{
            position: "absolute",
            bottom: 5,
            fontWeight: "900",
            fontSize: 12,
            color: blue,
          }}
          allowFontScaling={false}
        >
          i
        </Text>
      </LinearGradient>
      <Text
        style={{
          fontSize: 23,
          letterSpacing: -1.2,
          color: ink,
          fontWeight: "800",
        }}
        maxFontSizeMultiplier={1.2}
      >
        IlmAI{" "}
        <Text style={{ fontWeight: "400", letterSpacing: -0.9 }}>Store</Text>
      </Text>
    </Pressable>
  );
}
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
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        s.action,
        {
          opacity: disabled ? 0.48 : pressed ? 0.83 : 1,
          transform: [{ scale: pressed ? 0.98 : 1 }],
        },
      ]}
    >
      <LinearGradient
        style={s.actionInner}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0.65 }}
        colors={soft ? ["#EDF3FF", "#E8EFFE"] : ["#236DF4", "#124BCB"]}
      >
        {icon && (
          <Ionicons name={icon} size={19} color={soft ? blue : "white"} />
        )}
        <Text
          style={[
            s.strong,
            {
              textAlign: "center",
              flexShrink: 1,
              color: soft ? blue : "white",
            },
          ]}
        >
          {title}
        </Text>
      </LinearGradient>
    </Pressable>
  );
}
export function Circle({
  icon,
  onPress,
  label,
  red = false,
  small = false,
  disabled = false,
}: {
  icon: Icon;
  onPress: () => void;
  label: string;
  red?: boolean;
  small?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      hitSlop={small ? 6 : 3}
      onPress={onPress}
      style={({ pressed }) => [
        s.circle,
        small && { width: 34, height: 34 },
        { opacity: disabled ? 0.38 : pressed ? 0.75 : 1 },
      ]}
    >
      <Ionicons
        name={icon}
        size={small ? 18 : 21}
        color={red ? "#D7355C" : ink}
      />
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
export function Photo({
  item,
  detail = false,
}: {
  item: Product;
  detail?: boolean;
}) {
  const uri = photo(item);
  return (
    <View style={[s.photo, detail && { borderRadius: 28 }]}>
      {uri ? (
        <Image
          source={{ uri }}
          style={StyleSheet.absoluteFill}
          transition={180}
          contentFit={detail ? "contain" : "cover"}
          recyclingKey={uri}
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
  base: { flex: 1, backgroundColor: paper },
  pad: { paddingHorizontal: 18, paddingBottom: 34, gap: 14 },
  row: { flexDirection: "row", alignItems: "center", gap: 9 },
  top: {
    minHeight: 62,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    paddingBottom: 3,
  },
  logo: {
    borderRadius: 12,
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
    boxShadow: "0px 3px 9px rgba(20,78,216,0.16)",
  },
  title: { fontSize: 30, letterSpacing: -1.1, fontWeight: "800", color: ink },
  head: { fontSize: 22, letterSpacing: -0.8, fontWeight: "700", color: ink },
  strong: { fontWeight: "600", fontSize: 15, color: ink, letterSpacing: -0.22 },
  body: { fontSize: 15, lineHeight: 22, color: muted },
  mini: { fontSize: 12, fontWeight: "500", color: muted },
  link: { fontSize: 14, fontWeight: "600", color: blue },
  tag: {
    fontSize: 11,
    color: blue,
    fontWeight: "700",
    letterSpacing: 1.3,
    textTransform: "uppercase",
  },
  circle: {
    width: 42,
    height: 42,
    borderRadius: 24,
    backgroundColor: "#FFFFFFF2",
    justifyContent: "center",
    alignItems: "center",
    borderColor: "#1728650F",
    borderWidth: hairline,
    boxShadow: "0 2px 8px rgba(15,28,73,0.06)",
  },
  search: {
    flex: 1,
    backgroundColor: "#EDF0F6",
    borderRadius: 23,
    minHeight: 46,
    paddingHorizontal: 15,
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
  },
  box: {
    backgroundColor: "white",
    borderRadius: 24,
    padding: 18,
    gap: 14,
    borderWidth: hairline,
    borderColor: "#0A174616",
    boxShadow: "0 5px 14px rgba(31,45,80,0.035)",
  },
  action: { borderRadius: 28, overflow: "hidden" },
  actionInner: {
    minHeight: 50,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: "row",
    gap: 8,
  },
  photo: {
    width: "100%",
    aspectRatio: 1,
    backgroundColor: "#E9ECF4",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    borderRadius: 20,
  },
  hero: {
    overflow: "hidden",
    borderRadius: 27,
    backgroundColor: "#020825",
    justifyContent: "space-between",
    alignItems: "flex-start",
    paddingHorizontal: 22,
    paddingVertical: 23,
    gap: 12,
  },
  heroLine: {
    color: "#fff",
    fontWeight: "700",
    letterSpacing: -1.7,
    includeFontPadding: false,
  },
  heroAccent: {
    fontFamily: Platform.OS === "ios" ? "Georgia" : "serif",
    fontStyle: "italic",
    color: "#BFD6FF",
    letterSpacing: -1.5,
    includeFontPadding: false,
  },
  chip: {
    paddingHorizontal: 15,
    paddingVertical: 12,
    backgroundColor: "white",
    borderColor: "#DFE4EF",
    borderWidth: hairline,
    borderRadius: 24,
    marginRight: 7,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  card: { marginBottom: 20 },
  tabs: {
    backgroundColor: "#FFFFFFFA",
    flexDirection: "row",
    marginHorizontal: 12,
    marginTop: 5,
    marginBottom: 6,
    padding: 5,
    borderRadius: 34,
    borderWidth: hairline,
    borderColor: "#0D245814",
    boxShadow: "0 5px 22px rgba(25,45,85,0.11)",
  },
  tab: {
    flex: 1,
    minHeight: 53,
    borderRadius: 28,
    justifyContent: "center",
    alignItems: "center",
    gap: 3,
    paddingVertical: 5,
  },
  divider: {
    borderBottomWidth: hairline,
    borderBottomColor: "#D8DFE9",
    paddingVertical: 12,
  },
});
