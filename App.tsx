import React, { useEffect, useRef, useState } from "react";
import {
  Alert,
  BackHandler,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { StatusBar } from "expo-status-bar";
import * as Browser from "expo-web-browser";
import { Browse, Details } from "./src/Browse";
import { StorePage } from "./src/StorePage";
import { useSession } from "./src/session";
import {
  type Product,
  type Order,
  type Cart,
  type Line,
  afterGoogle,
  amount,
  cashEligible,
  RETURN,
  readCallback,
  googleURL,
} from "./src/store";
import {
  Action,
  Wordmark,
  blue,
  Circle,
  type Icon,
  ink,
  Loading,
  muted,
  Panel,
  s,
} from "./src/ui";

const tabs = [
  ["Home", "home-outline", "home"],
  ["Shop", "grid-outline", "grid"],
  ["Notes", "book-outline", "book"],
  ["Basket", "bag-outline", "bag"],
  ["Account", "person-outline", "person"],
] as const;
type Tab = (typeof tabs)[number][0];
function message(e: unknown) {
  return e instanceof Error ? e.message : "Please try again.";
}
function Store() {
  const { call, bridge, reconnect } = useSession();
  const [tab, choose] = useState<Tab>("Home");
  const [item, view] = useState<Product | null>(null);
  const [page, web] = useState("");
  const [cart, cartSet] = useState<Cart>();
  const [email, user] = useState<string | null>(null);
  const [admin, setAdmin] = useState(false);
  const [saved, liked] = useState<string[]>([]);
  const [orders, history] = useState<Order[]>([]);
  const [busy, setBusy] = useState(false);
  const [accountWarning, warnAccount] = useState(false);
  const [failure, fail] = useState("");
  const [refreshing, pending] = useState(false);
  const [loginBusy, authenticating] = useState(false);
  const locked = useRef(false);
  const generation = useRef(0);
  function go(t: Tab) {
    if (t === "Notes") {
      web("/store/ilm-ai-notes");
      return;
    }
    view(null);
    choose(t);
    if (t === "Account" || t === "Basket") {
      if (failure) retry();
      else void sync();
    }
  }
  async function sync() {
    const id = ++generation.current;
    pending(true);
    warnAccount(false);
    fail("");
    try {
      const profile = await call<{ email: string | null; admin?: boolean }>(
        "/api/mobile",
        "POST",
        { action: "profile" },
      );
      if (id !== generation.current) return;
      user(profile.email);
      setAdmin(!!profile.email && profile.admin === true);
      if (!profile.email || profile.email !== email) {
        liked([]);
        history([]);
      }
      const fresh = await call<Cart>("/api/cart");
      if (id === generation.current) cartSet(fresh);
      if (profile.email) {
        const [list, orders] = await Promise.allSettled([
          call<{ productIds: string[] }>("/api/wishlist"),
          call<{ items: Order[] }>("/api/orders"),
        ]);
        if (id === generation.current) {
          if (list.status === "fulfilled") liked(list.value.productIds);
          if (orders.status === "fulfilled") history(orders.value.items);
          warnAccount(
            list.status === "rejected" || orders.status === "rejected",
          );
        }
      }
    } catch (e) {
      if (id === generation.current) {
        setAdmin(false);
        user(null);
        history([]);
        liked([]);
        cartSet(undefined);
        fail(message(e));
      }
    } finally {
      if (id === generation.current) pending(false);
    }
  }
  useEffect(() => {
    void sync();
    return () => {
      generation.current++;
    };
  }, []);
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (page) return false;
      if (item) {
        view(null);
        return true;
      }
      if (tab !== "Home") {
        choose("Home");
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [tab, item, page]);
  function task(work: () => Promise<void>) {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    work()
      .catch((e) => Alert.alert("IlmAI Store", message(e)))
      .finally(() => {
        locked.current = false;
        setBusy(false);
      });
  }
  function google() {
    task(async () => {
      authenticating(true);
      try {
        const start = await call<{ url: string; state: string }>(
          "/api/mobile",
          "POST",
          { action: "start" },
        );
        const result = await Browser.openAuthSessionAsync(
          googleURL(start.url, start.state),
          RETURN,
        );
        if (result.type !== "success") return;
        const code = readCallback(result.url, start.state);
        await call("/api/mobile", "POST", {
          action: "finish",
          state: start.state,
          code,
        });
        web("");
        await call("/api/cart/merge", "POST").catch(() =>
          Alert.alert(
            "Check your basket",
            "Some guest items may not have transferred.",
          ),
        );
        await sync();
        const { destination } = await call<{ destination: string }>(
          "/api/auth/post-login-destination",
        );
        const nextPage = afterGoogle(destination, page);
        if (nextPage) web(nextPage);
        else if (page) go("Account");
      } finally {
        authenticating(false);
      }
    });
  }
  function logout() {
    task(async () => {
      await call("/api/mobile", "POST", { action: "logout" });
      setAdmin(false);
      user(null);
      history([]);
      liked([]);
      cartSet(undefined);
      await sync();
    });
  }
  function save(product: Product) {
    if (!email) {
      web("/login");
      return;
    }
    task(async () => {
      const id = product.id;
      if (saved.includes(id)) {
        await call("/api/wishlist/" + id, "DELETE");
        liked((old) => old.filter((p) => p !== id));
      } else {
        await call("/api/wishlist", "POST", { productId: id });
        liked((old) => [...old, id]);
      }
    });
  }
  function add(variantId: string, quantity: number) {
    task(async () => {
      if (!cart) await call("/api/cart");
      const fresh = await call<Cart>("/api/cart", "POST", {
        variantId,
        quantity,
      });
      cartSet(fresh);
      fail("");
      view(null);
      choose("Basket");
    });
  }
  function change(l: Line, quantity: number) {
    if (busy || refreshing || quantity < 0 || quantity > 99) return;
    task(async () => {
      cartSet(
        await call<Cart>("/api/cart", "PATCH", { cartItemId: l.id, quantity }),
      );
    });
  }
  function retry() {
    reconnect();
    void sync();
  }
  const count = cart?.items.reduce((n, i) => n + i.quantity, 0) ?? 0;
  const error = (
    <Panel
      icon="cloud-offline-outline"
      title="Store unavailable"
      detail={failure}
      press={retry}
      button="Reconnect"
    />
  );
  const refresh = (
    <RefreshControl
      refreshing={refreshing}
      onRefresh={() => void sync()}
      tintColor={blue}
    />
  );
  function option(icon: Icon, title: string, path: string) {
    return (
      <Pressable
        key={path}
        onPress={() => web(path)}
        style={[s.row, s.divider]}
      >
        <Ionicons name={icon} color={blue} size={21} />
        <Text style={[s.strong, { flex: 1 }]}>{title}</Text>
        <Ionicons name="chevron-forward" color={muted} size={17} />
      </Pressable>
    );
  }
  return (
    <SafeAreaView style={s.base}>
      <StatusBar style="dark" />
      {bridge}
      <View style={{ flex: 1 }}>
        {!item && (
          <View style={s.top}>
            <Wordmark home={() => go("Home")} />
            <View style={s.row}>
              <Circle
                label="Wishlist"
                icon={saved.length ? "heart" : "heart-outline"}
                red={!!saved.length}
                onPress={() => web("/account#wishlist")}
              />
              <Circle
                label="My orders"
                icon="cube-outline"
                onPress={() => web("/orders")}
              />
            </View>
          </View>
        )}
        {(tab === "Home" || tab === "Shop") && (
          <View style={{ flex: 1, display: item ? "none" : "flex" }}>
            <Browse
              key={tab}
              home={tab === "Home"}
              shop={() => go("Shop")}
              open={view}
              save={save}
              saved={saved}
              showWeb={web}
            />
          </View>
        )}
        {item ? (
          <Details
            key={item.id}
            back={() => view(null)}
            basket={() => go("Basket")}
            cartCount={count}
            item={item}
            save={() => save(item)}
            saved={saved.includes(item.id)}
            add={add}
            busy={busy || refreshing}
            showWeb={web}
          />
        ) : tab === "Basket" ? (
          <ScrollView contentContainerStyle={s.pad} refreshControl={refresh}>
            <Text style={s.title}>Your basket</Text>
            {failure ? (
              error
            ) : !cart ? (
              <Loading />
            ) : !count ? (
              <Panel
                icon="bag-handle-outline"
                title="Your basket is empty"
                detail="Browse the store to find your next study essential."
                button="Shop now"
                press={() => go("Shop")}
              />
            ) : (
              <>
                {cart.items.map((l) => (
                  <View key={l.id} style={s.box}>
                    <Pressable
                      onPress={() =>
                        web("/store/" + encodeURIComponent(l.productSlug))
                      }
                    >
                      <Text style={s.strong}>{l.productTitle}</Text>
                      {!!l.variantName && (
                        <Text style={s.body}>{l.variantName}</Text>
                      )}
                    </Pressable>
                    <View style={s.row}>
                      <Circle
                        icon={l.quantity === 1 ? "trash-outline" : "remove"}
                        disabled={busy || refreshing}
                        label="Decrease or remove"
                        onPress={() => change(l, l.quantity - 1)}
                      />
                      <Text style={s.strong}>{l.quantity}</Text>
                      <Circle
                        icon="add"
                        disabled={busy || refreshing || l.quantity >= 99}
                        label="Increase quantity"
                        onPress={() => change(l, l.quantity + 1)}
                      />
                      <Text style={[s.strong, { flex: 1, textAlign: "right" }]}>
                        {amount(l.unitPrice, l.quantity)}
                      </Text>
                    </View>
                  </View>
                ))}
                <View style={s.box}>
                  <View style={[s.row, { justifyContent: "space-between" }]}>
                    <Text style={s.strong}>Subtotal</Text>
                    <Text style={s.head}>{amount(cart.subtotal)}</Text>
                  </View>
                  <Text style={s.body}>
                    {cashEligible(cart)
                      ? "Delivery and discounts are calculated at checkout."
                      : "Cash on delivery is available for physical goods and books priced in PKR. Review your basket for other options."}
                  </Text>
                  <Action
                    disabled={busy || refreshing}
                    title={
                      cashEligible(cart)
                        ? "Continue to checkout"
                        : "Review basket"
                    }
                    icon="lock-closed-outline"
                    onPress={() =>
                      web(cashEligible(cart) ? "/checkout" : "/cart")
                    }
                  />
                </View>
              </>
            )}
          </ScrollView>
        ) : tab === "Account" ? (
          <ScrollView contentContainerStyle={s.pad} refreshControl={refresh}>
            <Text style={s.title}>Account</Text>
            {failure ? (
              error
            ) : refreshing && !email ? (
              <Loading />
            ) : email ? (
              <View style={s.box}>
                <Text style={s.strong}>{email}</Text>
                {option(
                  "person-outline",
                  "Manage account & addresses",
                  "/account",
                )}
                {option(
                  "heart-outline",
                  "Wishlist (" + saved.length + ")",
                  "/account#wishlist",
                )}
                {option("cube-outline", "All orders & returns", "/orders")}
                <Action
                  title="Sign out"
                  soft
                  disabled={busy}
                  onPress={logout}
                />
              </View>
            ) : (
              <View style={s.box}>
                <Text style={s.head}>Welcome to IlmAI</Text>
                <Text style={s.body}>
                  Sign in to save favourites, manage addresses and track your
                  orders.
                </Text>
                <Action
                  icon="logo-google"
                  title={loginBusy ? "Signing in…" : "Continue with Google"}
                  disabled={busy}
                  onPress={google}
                />
                <Action
                  soft
                  icon="mail-outline"
                  title="Sign in with email"
                  onPress={() => web("/login")}
                />
                <Pressable onPress={() => web("/signup")}>
                  <Text
                    style={[
                      s.link,
                      { textAlign: "center", paddingVertical: 6 },
                    ]}
                  >
                    Create an account
                  </Text>
                </Pressable>
              </View>
            )}
            {email && accountWarning && (
              <Pressable onPress={() => void sync()}>
                <Text style={s.link}>
                  Some account details did not load. Tap to refresh.
                </Text>
              </Pressable>
            )}
            {email && !!orders.length && (
              <>
                <Text style={s.head}>Recent orders</Text>
                {orders.slice(0, 5).map((o) => (
                  <Pressable
                    style={s.box}
                    key={o.id}
                    onPress={() => web("/orders/" + encodeURIComponent(o.id))}
                  >
                    <View style={[s.row, { justifyContent: "space-between" }]}>
                      <Text style={s.strong}>{o.orderNumber}</Text>
                      <Text style={s.link}>{amount(o.total)}</Text>
                    </View>
                    <Text style={s.body} numberOfLines={2}>
                      {o.items.map((i) => i.productName).join(", ")}
                    </Text>
                    <Text style={s.mini}>
                      Payment · {o.paymentStatus} Delivery ·{" "}
                      {o.fulfillmentStatus}
                    </Text>
                  </Pressable>
                ))}
              </>
            )}
            {email && admin && (
              <View style={[s.box, { gap: 2 }]}>
                <Text style={s.tag}>Store admin</Text>
                {option("speedometer-outline", "Control centre", "/admin")}
                {option(
                  "file-tray-full-outline",
                  "Pending requests",
                  "/admin/requests",
                )}
                {option(
                  "pricetags-outline",
                  "Products & imports",
                  "/admin/products",
                )}
                {option(
                  "layers-outline",
                  "Supplier stock",
                  "/admin/supplier-stock",
                )}
                {option(
                  "globe-outline",
                  "CJ Dropshipping",
                  "/admin/products/cj",
                )}
                {option("cube-outline", "Orders", "/admin/orders")}
              </View>
            )}
            <View style={[s.box, { gap: 2 }]}>
              {option(
                "school-outline",
                "Request university notes",
                "/store/university-note-request",
              )}
              {option(
                "earth-outline",
                "Global shop & tracking",
                "/international/cj",
              )}
              {option(
                "color-palette-outline",
                "Custom prints & tracking",
                "/international",
              )}
              {option("storefront-outline", "Seller portal", "/seller")}
              {option("qr-code-outline", "Shopkeeper", "/shopkeeper")}
              {option(
                "refresh-outline",
                "Shipping & returns",
                "/refund-policy",
              )}
              {option(
                "shield-checkmark-outline",
                "Privacy & account data",
                "/privacy",
              )}
              {option("document-text-outline", "Terms of service", "/terms")}
            </View>
          </ScrollView>
        ) : null}
        {!item && (
          <View style={s.tabs}>
            {tabs.map(([name, off, on]) => {
              const active = name === tab;
              return (
                <Pressable
                  key={name}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active }}
                  onPress={() => go(name)}
                  style={({ pressed }) => [
                    s.tab,
                    active && { backgroundColor: "#EEE9FF" },
                    pressed && { opacity: 0.65 },
                  ]}
                >
                  <View>
                    <Ionicons
                      name={active ? on : off}
                      size={23}
                      color={active ? blue : muted}
                    />
                    {name === "Basket" && count > 0 && (
                      <View
                        style={{
                          position: "absolute",
                          right: -13,
                          top: -5,
                          borderRadius: 10,
                          paddingHorizontal: 5,
                          backgroundColor: blue,
                        }}
                      >
                        <Text
                          style={{
                            color: "white",
                            fontSize: 11,
                            fontWeight: "700",
                          }}
                        >
                          {count}
                        </Text>
                      </View>
                    )}
                  </View>
                  <Text
                    maxFontSizeMultiplier={1.25}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    style={{
                      fontWeight: "600",
                      fontSize: 11,
                      color: active ? blue : muted,
                    }}
                  >
                    {name}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        )}
        {!!page && (
          <StorePage
            key={page}
            path={page}
            google={google}
            close={() => {
              web("");
              void sync();
            }}
          />
        )}
      </View>
    </SafeAreaView>
  );
}
export default function App() {
  return (
    <SafeAreaProvider>
      <Store />
    </SafeAreaProvider>
  );
}
