import React, { useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  Pressable,
  BackHandler,
  ActivityIndicator,
  StyleSheet,
  Linking,
} from "react-native";
import WebView from "react-native-webview";
import { Ionicons } from "@expo/vector-icons";
import * as Browser from "expo-web-browser";
import { Brand, blue } from "./ui";
import { SITE, storeURL } from "./store";

const presentation = `(function(){
if(location.origin!=='https://ilmai.store')return;
const css=document.createElement('style');
css.textContent='.store-dock,.app-promo{display:none!important}body{padding-bottom:0!important}';
document.head.appendChild(css);
})();true;`;
export function StorePage({
  path,
  close,
  google,
}: {
  path: string;
  close: () => void;
  google: () => void;
}) {
  const web = useRef<WebView<object>>(null);
  const [back, setBack] = useState(false);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  function goBack() {
    if (back) web.current?.goBack();
    else close();
    return true;
  }
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", goBack);
    return () => sub.remove();
  });
  const uri = SITE + path;
  function navigate(url: string) {
    if (storeURL(url) || url === "about:blank") return true;
    if (url.startsWith("https://"))
      void Browser.openBrowserAsync(url).catch(() => setFailed(true));
    else if (/^(mailto|tel):/.test(url))
      void Linking.openURL(url).catch(() => setFailed(true));
    return false;
  }
  if (!storeURL(uri)) return null;
  return (
    <View style={styles.cover}>
      <View style={styles.top}>
        <Pressable hitSlop={12} onPress={goBack} accessibilityLabel="Go back">
          <Ionicons name="chevron-back" size={26} color={blue} />
        </Pressable>
        <Brand compact />
        <Pressable hitSlop={12} onPress={close}>
          <Text style={styles.link}>Done</Text>
        </Pressable>
      </View>
      {failed ? (
        <View style={styles.center}>
          <Text>Unable to load this page.</Text>
          <Pressable
            onPress={() => {
              setBack(false);
              setFailed(false);
              setLoading(true);
            }}
          >
            <Text style={styles.link}>Try again</Text>
          </Pressable>
        </View>
      ) : (
        <WebView<object>
          ref={web}
          source={{ uri }}
          originWhitelist={["*"]}
          applicationNameForUserAgent="IlmAIStoreNative/1"
          injectedJavaScript={presentation}
          onShouldStartLoadWithRequest={(r) =>
            r.isTopFrame === false
              ? /^https:\/\//.test(r.url) || r.url === "about:blank"
              : navigate(r.url)
          }
          onNavigationStateChange={(e) => setBack(e.canGoBack)}
          onOpenWindow={(e) => {
            const url = e.nativeEvent.targetUrl;
            if (storeURL(url))
              web.current?.injectJavaScript(
                "window.location.assign(" + JSON.stringify(url) + "); true;",
              );
            else navigate(url);
          }}
          onMessage={({ nativeEvent: e }) => {
            if (storeURL(e.url) && e.data === "ilmai-google") google();
          }}
          onLoadStart={() => setLoading(true)}
          onLoadEnd={() => setLoading(false)}
          onHttpError={(e) => {
            if (e.nativeEvent.statusCode >= 500 && e.nativeEvent.url === uri)
              setFailed(true);
          }}
          onError={() => setFailed(true)}
          allowsBackForwardNavigationGestures
          allowFileAccess={false}
          mixedContentMode="never"
          thirdPartyCookiesEnabled={false}
        />
      )}
      {loading && !failed && (
        <ActivityIndicator
          color={blue}
          style={{ position: "absolute", top: 66, alignSelf: "center" }}
        />
      )}
    </View>
  );
}
const styles = StyleSheet.create({
  cover: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "white",
    zIndex: 50,
  },
  top: {
    paddingHorizontal: 18,
    height: 52,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: "#d8dfe8",
  },
  link: { color: blue, fontWeight: "600", fontSize: 16 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 20 },
});
