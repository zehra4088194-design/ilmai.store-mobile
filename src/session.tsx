import React, { useCallback, useEffect, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import WebView, { type WebViewMessageEvent } from "react-native-webview";
import { RELAY, bridgeRequest, relaySource } from "./store";
type Job = {
  resolve: (data: unknown) => void;
  reject: (error: Error) => void;
  script: string;
  sent: boolean;
  timer: ReturnType<typeof setTimeout>;
};
export type Call = <T>(
  path: string,
  method?: string,
  body?: object,
) => Promise<T>;
const source = { uri: RELAY };
export function useSession() {
  const web = useRef<WebView<object>>(null);
  const serial = useRef(0);
  const pending = useRef(new Map<number, Job>()).current;
  const ready = useRef(false);
  const failed = useRef(false);
  const [generation, restart] = useState(0);
  const send = useCallback((job: Job) => {
    if (!job.sent && ready.current && web.current) {
      job.sent = true;
      web.current.injectJavaScript(job.script);
    }
  }, []);
  const reset = useCallback(() => {
    ready.current = false;
    failed.current = true;
    for (const job of pending.values()) {
      clearTimeout(job.timer);
      job.reject(
        Error("Store connection lost. Refresh to check your changes."),
      );
    }
    pending.clear();
  }, [pending]);
  useEffect(() => reset, [reset]);
  const reconnect = useCallback(() => {
    reset();
    failed.current = false;
    restart((n) => n + 1);
  }, [reset]);
  const call: Call = useCallback(
    <T,>(path: string, method = "GET", body?: object) =>
      new Promise<T>((resolve, reject) => {
        if (failed.current) {
          reject(
            Error("Store connection unavailable. Tap Reconnect to try again."),
          );
          return;
        }
        if (!bridgeRequest(path, method)) {
          reject(Error("Unexpected Store request."));
          return;
        }
        const id = ++serial.current;
        const options = JSON.stringify({
          method,
          body: body ? JSON.stringify(body) : undefined,
          cache: "no-store",
          redirect: "error",
          credentials: "same-origin",
          headers: {
            "Content-Type": "application/json",
            "X-Ilmai-Mobile": "1",
          },
        });
        // Only the fixed Store document may use its own session. No cookies or
        // session tokens are copied to native storage or third-party pages.
        const script = `(function(){if(location.href!==${JSON.stringify(RELAY)})return;
   const emit=(ok,data)=>window.ReactNativeWebView.postMessage(JSON.stringify({id:${id},ok,data}));
   if(!document.querySelector('meta[name=ilmai-mobile][content="1"]')){emit(false,{error:"This version of the app needs the latest Store update."});return;}
   fetch(${JSON.stringify(path)},${options}).then(async r=>{const data=await r.json();emit(r.ok,r.ok?data:{error:data.error,status:r.status})}).catch(()=>emit(false,{}));
  })();true;`;
        const timer = setTimeout(() => {
          pending.delete(id);
          reject(
            Error(
              "Connection timed out. Check your basket or account before retrying.",
            ),
          );
        }, 22000);
        const job: Job = {
          script,
          sent: false,
          timer,
          resolve: (x) => resolve(x as T),
          reject,
        };
        pending.set(id, job);
        send(job);
      }),
    [pending, send],
  );
  function receive({ nativeEvent: e }: WebViewMessageEvent) {
    if (!ready.current || !relaySource(e.url)) return;
    try {
      const { id, ok, data } = JSON.parse(e.data);
      const job = pending.get(id);
      if (!job?.sent) return;
      clearTimeout(job.timer);
      pending.delete(id);
      if (ok) job.resolve(data);
      else
        job.reject(
          Object.assign(Error(data?.error || "Could not reach IlmAI Store."), {
            status: data?.status,
          }),
        );
    } catch {
      reset();
    }
  }
  const bridge = (
    <View
      style={styles.bridge}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <WebView<object>
        key={generation}
        ref={web}
        source={source}
        onMessage={receive}
        onLoadStart={() => {
          ready.current = false;
          failed.current = false;
        }}
        onLoad={({ nativeEvent: e }) => {
          if (e.url !== RELAY || failed.current) {
            reset();
            return;
          }
          ready.current = true;
          pending.forEach(send);
        }}
        onError={reset}
        onHttpError={reset}
        onContentProcessDidTerminate={reconnect}
        onRenderProcessGone={reconnect}
        onShouldStartLoadWithRequest={(r) => r.url === RELAY}
        allowFileAccess={false}
        mixedContentMode="never"
        thirdPartyCookiesEnabled={false}
      />
    </View>
  );
  return { call, bridge, reconnect };
}
const styles = StyleSheet.create({
  bridge: {
    position: "absolute",
    top: 0,
    left: 0,
    width: 1,
    height: 1,
    opacity: 0.01,
  },
});
