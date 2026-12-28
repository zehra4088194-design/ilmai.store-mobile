import { previousPrice, categoryIcon } from "./display";
import React, { useEffect, useRef, useState } from "react";
import {
  FlatList,
  Modal,
  Share,
  Alert,
  StyleSheet,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import {
  Action,
  type Icon,
  blue,
  Circle,
  ink,
  Loading,
  muted,
  Panel,
  Photo,
  s,
} from "./ui";
import {
  amount,
  SITE,
  catalog,
  catalogPath,
  chosen,
  type Category,
  type Product,
  type Query,
} from "./store";

export function Browse({
  home,
  shop,
  open,
  save,
  saved,
  showWeb,
}: {
  home: boolean;
  shop: () => void;
  open: (p: Product) => void;
  save: (p: Product) => void;
  saved: string[];
  showWeb: (p: string) => void;
}) {
  const { width } = useWindowDimensions();
  const cols = width >= 900 ? 4 : width >= 680 ? 3 : 2;
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [query, setQuery] = useState<Query>({});
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [revision, refresh] = useState(0);
  const [loading, setLoading] = useState(true);
  const [failure, setFailure] = useState(false);
  const [more, setMore] = useState(false);
  const list = useRef<FlatList<Product>>(null);
  function update(q: Query) {
    setPage(1);
    setProducts([]);
    setQuery(q);
    list.current?.scrollToOffset({ offset: 0, animated: true });
  }
  useEffect(() => {
    const timer = setTimeout(() => {
      if ((query.search ?? "") !== search.trim())
        update({ ...query, search: search.trim() });
    }, 380);
    return () => clearTimeout(timer);
  }, [search, query]);
  useEffect(() => {
    const ac = new AbortController();
    catalog<Category[]>("/api/categories", ac.signal)
      .then((data) => {
        if (Array.isArray(data)) setCategories(data);
      })
      .catch(() => {});
    return () => ac.abort();
  }, [revision]);
  useEffect(() => {
    const ac = new AbortController();
    let alive = true;
    setLoading(true);
    setFailure(false);
    const timer = setTimeout(() => ac.abort(), 18000);
    catalog<{ items: Product[]; total: number }>(
      catalogPath(query, page),
      ac.signal,
    )
      .then((data) => {
        if (!alive) return;
        if (!Array.isArray(data.items)) throw Error();
        setProducts((old) =>
          page === 1
            ? data.items
            : Array.from(
                new Map([...old, ...data.items].map((p) => [p.id, p])).values(),
              ),
        );
        setMore(page * 20 < data.total && data.items.length > 0);
      })
      .catch(() => {
        if (alive) setFailure(true);
      })
      .finally(() => {
        clearTimeout(timer);
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
      ac.abort();
      clearTimeout(timer);
    };
  }, [query, page, revision]);
  const [sheet, showSort] = useState(false);
  const order = query.sort ?? "newest";
  const orders = [
    ["newest", "Newest first"],
    ["price_asc", "Price low to high"],
    ["price_desc", "Price high to low"],
  ] as const;
  const hero =
    home && !query.search && !query.categorySlug && !query.productType;
  const heroSize = Math.min(43, Math.max(29, (width - 36) * 0.111));
  function chip(
    title: string,
    active: boolean,
    press: () => void,
    key: string,
    ico: Icon,
  ) {
    return (
      <Pressable
        key={key}
        accessibilityRole="button"
        accessibilityState={{ selected: active }}
        onPress={press}
        style={({ pressed }) => [
          s.chip,
          active && { backgroundColor: ink, borderColor: ink },
          pressed && { opacity: 0.72 },
        ]}
      >
        <Ionicons name={ico} size={16} color={active ? "white" : blue} />
        <Text
          style={[s.strong, { fontSize: 13, color: active ? "white" : ink }]}
        >
          {title}
        </Text>
      </Pressable>
    );
  }
  const top = (
    <View style={{ gap: 15, marginBottom: 14 }}>
      <View style={s.row}>
        <View style={s.search}>
          <Ionicons name="search" size={19} color={muted} />
          <TextInput
            style={{
              flex: 1,
              fontSize: 15,
              color: ink,
              minHeight: 46,
              paddingVertical: 8,
            }}
            placeholder="Search products and notes"
            placeholderTextColor={muted}
            accessibilityLabel="Search the store"
            maxLength={200}
            value={search}
            onChangeText={setSearch}
            returnKeyType="search"
            onSubmitEditing={() => update({ ...query, search: search.trim() })}
          />
          {!!search && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Clear search"
              hitSlop={10}
              onPress={() => setSearch("")}
            >
              <Ionicons name="close-circle" size={19} color={muted} />
            </Pressable>
          )}
        </View>
        <Circle
          icon="options-outline"
          onPress={() => showSort(true)}
          label="Sort products"
        />
      </View>
      {hero && (
        <View
          style={[
            s.hero,
            { minHeight: Math.min(340, Math.max(209, (width - 36) * 0.648)) },
          ]}
        >
          <Image
            source={require("../assets/midnight.webp")}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            contentPosition="right top"
          />
          <LinearGradient
            start={{ x: 0, y: 0.5 }}
            end={{ x: 0.66, y: 0.5 }}
            colors={["#020824B8", "#02082400"]}
            style={StyleSheet.absoluteFill}
          />
          <Text
            maxFontSizeMultiplier={1.14}
            style={[
              s.tag,
              { fontSize: 10, color: "#C2D5FF", letterSpacing: 1.6 },
            ]}
          >
            The study edit
          </Text>
          <View
            accessible
            accessibilityLabel="Study in style."
            accessibilityRole="header"
          >
            <Text
              maxFontSizeMultiplier={1.13}
              style={[
                s.heroLine,
                { fontSize: heroSize, lineHeight: heroSize * 1.07 },
              ]}
            >
              Study
            </Text>
            <Text
              maxFontSizeMultiplier={1.13}
              style={[
                s.heroAccent,
                { fontSize: heroSize * 0.96, lineHeight: heroSize * 1.23 },
              ]}
            >
              in style.
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            onPress={shop}
            style={({ pressed }) => [
              s.row,
              {
                backgroundColor: pressed ? "#D1E3FF" : "white",
                minHeight: 42,
                paddingHorizontal: 17,
                borderRadius: 22,
              },
            ]}
          >
            <Text style={[s.strong, { fontSize: 14 }]}>Shop now</Text>
            <Ionicons name="arrow-forward" size={17} color={ink} />
          </Pressable>
        </View>
      )}
      <ScrollView
        horizontal
        keyboardShouldPersistTaps="handled"
        showsHorizontalScrollIndicator={false}
        style={{ marginHorizontal: -18 }}
        contentContainerStyle={{ paddingHorizontal: 18 }}
      >
        {chip(
          "All",
          !query.categorySlug && !query.productType,
          () => update({ search: query.search, sort: query.sort }),
          "all",
          "grid-outline",
        )}
        {chip(
          "Study notes",
          false,
          () => showWeb("/store/ilm-ai-notes"),
          "notes",
          "book-outline",
        )}
        {chip(
          "Global shop",
          false,
          () => showWeb("/international/cj"),
          "global",
          "earth-outline",
        )}
        {chip(
          "Custom prints",
          false,
          () => showWeb("/international"),
          "prints",
          "color-palette-outline",
        )}
        {categories
          .filter(
            (c) => c.slug !== "notes" && c.name.toLowerCase() !== "study notes",
          )
          .map((c) =>
            chip(
              c.name,
              query.categorySlug === c.slug,
              () =>
                update({
                  ...query,
                  categorySlug: c.slug,
                  productType: undefined,
                }),
              c.id,
              categoryIcon(c.name),
            ),
          )}
        {chip(
          "Software",
          query.productType === "app",
          () =>
            update({ ...query, categorySlug: undefined, productType: "app" }),
          "apps",
          "apps-outline",
        )}
      </ScrollView>
      <View style={[s.row, { justifyContent: "space-between", marginTop: 2 }]}>
        <Text style={[s.head, { flex: 1 }]} numberOfLines={1}>
          {query.search
            ? "Results"
            : hero && order === "newest"
              ? "New arrivals"
              : (categories.find((c) => c.slug === query.categorySlug)?.name ??
                (query.productType ? "Software" : "Shop all"))}
        </Text>
        {hero && order === "newest" ? (
          <Pressable
            hitSlop={10}
            onPress={shop}
            accessibilityRole="button"
            style={[s.row, { gap: 3 }]}
          >
            <Text style={s.link}>View all</Text>
            <Ionicons name="chevron-forward" color={blue} size={14} />
          </Pressable>
        ) : (
          <Pressable
            hitSlop={9}
            accessibilityRole="button"
            style={[s.row, { gap: 4 }]}
            onPress={() => showSort(true)}
          >
            <Text style={s.link}>
              {order === "price_asc"
                ? "Price ↑"
                : order === "price_desc"
                  ? "Price ↓"
                  : "Newest"}
            </Text>
            <Ionicons name="chevron-down" size={15} color={blue} />
          </Pressable>
        )}
      </View>
      <Modal
        statusBarTranslucent
        animationType="slide"
        transparent
        visible={sheet}
        onRequestClose={() => showSort(false)}
      >
        <View style={{ flex: 1, justifyContent: "flex-end" }}>
          <Pressable
            accessibilityLabel="Close sort options"
            style={[
              StyleSheet.absoluteFill,
              { backgroundColor: "rgba(6,16,39,.36)" },
            ]}
            onPress={() => showSort(false)}
          />
          <View
            accessibilityViewIsModal
            style={{
              backgroundColor: "white",
              borderTopLeftRadius: 28,
              borderTopRightRadius: 28,
              padding: 24,
              paddingBottom: 46,
            }}
          >
            <View
              style={[
                s.row,
                { justifyContent: "space-between", marginBottom: 10 },
              ]}
            >
              <Text style={s.head}>Sort by</Text>
              <Circle
                icon="close"
                label="Close"
                onPress={() => showSort(false)}
              />
            </View>
            {orders.map(([id, title]) => (
              <Pressable
                key={id}
                accessibilityRole="radio"
                accessibilityState={{ checked: order === id }}
                style={[
                  s.row,
                  s.divider,
                  { justifyContent: "space-between", minHeight: 54 },
                ]}
                onPress={() => {
                  showSort(false);
                  if (order !== id) update({ ...query, sort: id });
                }}
              >
                <Text style={[s.strong, order === id && { color: blue }]}>
                  {title}
                </Text>
                <Ionicons
                  name={order === id ? "checkmark-circle" : "ellipse-outline"}
                  size={22}
                  color={order === id ? blue : "#C0C7D7"}
                />
              </Pressable>
            ))}
          </View>
        </View>
      </Modal>
    </View>
  );
  return (
    <FlatList
      key={cols}
      ref={list}
      contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 25 }}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      data={products}
      numColumns={cols}
      keyExtractor={(p) => p.id}
      columnWrapperStyle={{ gap: 14 }}
      ListHeaderComponent={top}
      refreshing={loading && !!products.length && page === 1}
      onRefresh={() => {
        setPage(1);
        refresh((n) => n + 1);
      }}
      renderItem={({ item: p }) => {
        const liked = saved.includes(p.id);
        const variant = chosen(p);
        const price = variant?.price ?? p.basePrice;
        const compare = previousPrice(p, price);
        const unavailable =
          variant?.inStock === false &&
          p.variants.every((v) => v.inStock === false);
        return (
          <View
            style={[s.card, { width: (width - 36 - 14 * (cols - 1)) / cols }]}
          >
            <Pressable
              onPress={() => open(p)}
              accessibilityRole="button"
              accessibilityLabel={[
                p.title,
                amount(price),
                unavailable ? "Sold out" : "",
              ].join(" ")}
              style={({ pressed }) => ({ opacity: pressed ? 0.8 : 1 })}
            >
              <View>
                <Photo item={p} />
                {unavailable && (
                  <View
                    style={{
                      position: "absolute",
                      left: 9,
                      bottom: 9,
                      backgroundColor: "#10192DE6",
                      paddingVertical: 5,
                      paddingHorizontal: 9,
                      borderRadius: 16,
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 11,
                        color: "white",
                        fontWeight: "600",
                      }}
                    >
                      Sold out
                    </Text>
                  </View>
                )}
              </View>
              <View style={{ paddingHorizontal: 3, paddingTop: 10, gap: 5 }}>
                <Text
                  style={[s.strong, { fontSize: 15, lineHeight: 19 }]}
                  numberOfLines={2}
                >
                  {p.title}
                </Text>
                <View style={[s.row, { gap: 6, flexWrap: "wrap" }]}>
                  <Text
                    style={{
                      color: ink,
                      fontWeight: "700",
                      fontSize: 16,
                      letterSpacing: -0.5,
                    }}
                  >
                    {amount(price)}
                  </Text>
                  {compare && (
                    <Text
                      style={[
                        s.mini,
                        { textDecorationLine: "line-through", color: muted },
                      ]}
                    >
                      {amount(compare)}
                    </Text>
                  )}
                </View>
              </View>
            </Pressable>
            <View style={{ position: "absolute", right: 9, top: 9 }}>
              <Circle
                small
                icon={liked ? "heart" : "heart-outline"}
                label={liked ? "Remove from wishlist" : "Save item"}
                red={liked}
                onPress={() => save(p)}
              />
            </View>
          </View>
        );
      }}
      ListFooterComponent={
        failure ? (
          <Panel
            icon="cloud-offline-outline"
            title="Couldn’t load products"
            detail="Check your connection and try again."
            button="Retry"
            press={() => refresh((n) => n + 1)}
          />
        ) : loading ? (
          <Loading />
        ) : more ? (
          <Action
            soft
            title="Load more"
            onPress={() => setPage((p) => p + 1)}
          />
        ) : !products.length ? (
          <Panel
            icon="search-outline"
            title="No products found"
            detail="Try another category or search term."
            button="Clear filters"
            press={() => {
              setSearch("");
              update({});
            }}
          />
        ) : undefined
      }
    />
  );
}

export function Details({
  item,
  save,
  saved,
  add,
  showWeb,
  busy,
  basket,
  cartCount,
  back,
}: {
  item: Product;
  save: () => void;
  saved: boolean;
  add: (id: string, n: number) => void;
  showWeb: (p: string) => void;
  busy: boolean;
  basket: () => void;
  cartCount: number;
  back: () => void;
}) {
  const [product, set] = useState(item);
  const [detailState, status] = useState<"loading" | "ready" | "failed">(
    "loading",
  );
  const [attempt, retry] = useState(0);
  const [vid, select] = useState(chosen(item)?.id);
  const [count, change] = useState(1);
  const [index, setIndex] = useState(0);
  const { width, height, fontScale } = useWindowDimensions();
  const edge = Math.min(width - 28, Math.round(height * 0.55), 515);
  const path = "/store/" + encodeURIComponent(item.slug);
  useEffect(() => {
    const ac = new AbortController();
    let cancelled = false;
    status("loading");
    const timeout = setTimeout(() => ac.abort(), 18000);
    catalog<Product>(
      "/api/products/" + encodeURIComponent(item.slug),
      ac.signal,
    )
      .then((p) => {
        if (cancelled) return;
        if (ac.signal.aborted || p.id !== item.id || !Array.isArray(p.variants))
          throw Error("Unavailable");
        set(p);
        status("ready");
      })
      .catch(() => {
        if (!cancelled) status("failed");
      })
      .finally(() => clearTimeout(timeout));
    return () => {
      cancelled = true;
      clearTimeout(timeout);
      ac.abort();
    };
  }, [item.id, item.slug, attempt]);
  const v = product.variants.find((x) => x.id === vid) ?? chosen(product);
  const price = v?.price ?? product.basePrice;
  const compare = previousPrice(product, price);
  const physical =
    v &&
    ["book", "physical"].includes(product.productType) &&
    v.price.currency === "PKR";
  const images = [...product.media].sort(
    (a, b) => Number(!!b.isPrimary) - Number(!!a.isPrimary),
  );
  const category = product.categories[0]?.name;
  const description = product.description
    ?.replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const share = () =>
    Share.share({
      title: product.title,
      message: product.title + "\n" + SITE + path,
    }).catch(() => Alert.alert("Sharing unavailable", "Please try again."));
  const stacked = width < 358 || fontScale > 1.3;
  return (
    <View style={{ flex: 1 }}>
      <View style={[s.top, { paddingTop: 2 }]}>
        <Circle label="Back" icon="chevron-back" onPress={back} />
        <Text
          style={[
            s.strong,
            { flex: 1, textAlign: "center", paddingLeft: width > 370 ? 48 : 0 },
          ]}
          numberOfLines={1}
          adjustsFontSizeToFit
        >
          Product details
        </Text>
        <View style={s.row}>
          <Circle label="Share product" icon="share-outline" onPress={share} />
          <View>
            <Circle
              label={"Basket, " + cartCount + " items"}
              icon="bag-handle-outline"
              onPress={basket}
            />
            {cartCount > 0 && (
              <View
                pointerEvents="none"
                style={{
                  position: "absolute",
                  right: -4,
                  top: -1,
                  minWidth: 18,
                  paddingHorizontal: 5,
                  borderRadius: 11,
                  backgroundColor: blue,
                }}
              >
                <Text
                  style={{
                    textAlign: "center",
                    fontSize: 11,
                    lineHeight: 18,
                    fontWeight: "700",
                    color: "white",
                  }}
                >
                  {cartCount}
                </Text>
              </View>
            )}
          </View>
        </View>
      </View>
      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: 14,
          paddingBottom: 30,
          gap: 18,
        }}
      >
        <View
          style={{
            width: edge,
            alignSelf: "center",
            borderRadius: 28,
            overflow: "hidden",
          }}
        >
          {images.length > 1 ? (
            <ScrollView
              key={edge + "-" + images.length}
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              onMomentumScrollEnd={(e) =>
                setIndex(Math.round(e.nativeEvent.contentOffset.x / edge))
              }
            >
              {images.map((im, i) => (
                <View key={im.url + i} style={{ width: edge }}>
                  <Photo detail item={{ ...product, media: [im] }} />
                </View>
              ))}
            </ScrollView>
          ) : (
            <Photo detail item={product} />
          )}
          <View style={{ position: "absolute", top: 14, right: 14 }}>
            <Circle
              icon={saved ? "heart" : "heart-outline"}
              label="Wishlist"
              red={saved}
              onPress={save}
            />
          </View>
          {images.length > 1 && (
            <View
              pointerEvents="none"
              style={{
                position: "absolute",
                bottom: 13,
                alignSelf: "center",
                paddingHorizontal: 13,
                paddingVertical: 6,
                borderRadius: 20,
                backgroundColor: "#101726AD",
              }}
            >
              <Text style={{ fontSize: 12, fontWeight: "600", color: "white" }}>
                {Math.min(index + 1, images.length)} / {images.length}
              </Text>
            </View>
          )}
        </View>
        <View style={{ gap: 12, paddingHorizontal: 6 }}>
          <View style={[s.row, { justifyContent: "space-between" }]}>
            <Text style={[s.tag, { flex: 1 }]} numberOfLines={1}>
              {category ??
                (physical ? "Store collection" : product.productType)}
            </Text>
            {physical && v.inStock !== undefined && (
              <View style={[s.row, { gap: 5 }]}>
                <View
                  style={{
                    height: 7,
                    width: 7,
                    borderRadius: 5,
                    backgroundColor: v.inStock ? "#118456" : "#B0384A",
                  }}
                />
                <Text
                  style={[s.mini, { color: v.inStock ? "#086B47" : "#A5283C" }]}
                >
                  {v.inStock ? "In stock" : "Sold out"}
                </Text>
              </View>
            )}
          </View>
          <Text
            accessibilityRole="header"
            style={[s.title, { fontSize: 26, letterSpacing: -0.85 }]}
          >
            {product.title}
          </Text>
          <View style={[s.row, { flexWrap: "wrap" }]}>
            <Text style={[s.head, { fontSize: 23 }]}>{amount(price)}</Text>
            {compare && (
              <Text style={[s.body, { textDecorationLine: "line-through" }]}>
                {amount(compare)}
              </Text>
            )}
          </View>
          {physical && product.deliveryFee && (
            <Text style={s.body}>
              {product.deliveryFee.amountMinor > 0
                ? "Delivery fee · " + amount(product.deliveryFee)
                : "Delivery calculated at checkout"}
            </Text>
          )}
          {product.variants.length > 1 && (
            <View style={[s.row, { flexWrap: "wrap" }]}>
              {product.variants.map((x) => (
                <Pressable
                  key={x.id}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: x.id === v?.id }}
                  onPress={() => {
                    select(x.id);
                    change(1);
                  }}
                  style={[
                    s.chip,
                    x.id === v?.id && {
                      backgroundColor: "#F1EDFF",
                      borderColor: blue,
                      borderWidth: 1,
                    },
                  ]}
                >
                  <Text style={[s.strong, x.id === v?.id && { color: blue }]}>
                    {x.name}
                  </Text>
                </Pressable>
              ))}
            </View>
          )}
          <Pressable
            accessibilityRole="button"
            style={[
              s.row,
              s.divider,
              {
                paddingVertical: 16,
                borderTopWidth: StyleSheet.hairlineWidth,
                marginTop: 4,
              },
            ]}
            onPress={() => showWeb(path)}
          >
            <Ionicons name="reader-outline" size={21} color={ink} />
            <Text style={[s.strong, { flex: 1 }]}>Reviews & full details</Text>
            <Ionicons name="chevron-forward" color={muted} size={17} />
          </Pressable>
          {!!description && <Text style={s.body}>{description}</Text>}
        </View>
      </ScrollView>
      <View
        style={{
          backgroundColor: "#fff",
          borderTopColor: "#DFE4EF",
          borderTopWidth: StyleSheet.hairlineWidth,
          padding: 14,
        }}
      >
        {detailState === "failed" ? (
          <Action
            title="Recheck price & stock"
            icon="refresh-outline"
            onPress={() => retry((n) => n + 1)}
          />
        ) : detailState === "loading" ? (
          <Action title="Checking availability…" disabled onPress={() => {}} />
        ) : physical ? (
          <View
            style={{
              flexDirection: stacked ? "column" : "row",
              alignItems: "center",
              gap: 10,
            }}
          >
            <View
              style={[
                s.row,
                {
                  borderRadius: 30,
                  backgroundColor: "#F1F4F9",
                  minHeight: 50,
                  padding: 4,
                  gap: 2,
                },
              ]}
            >
              <Circle
                small
                label="Decrease quantity"
                icon="remove"
                disabled={busy || count <= 1}
                onPress={() => change((n) => Math.max(n - 1, 1))}
              />
              <Text
                style={[
                  s.strong,
                  {
                    minWidth: 32,
                    textAlign: "center",
                    fontVariant: ["tabular-nums"],
                  },
                ]}
              >
                {count}
              </Text>
              <Circle
                small
                label="Increase quantity"
                icon="add"
                disabled={busy || count >= 99}
                onPress={() => change((n) => Math.min(n + 1, 99))}
              />
            </View>
            <View style={stacked ? { width: "100%" } : { flex: 1 }}>
              <Action
                icon="bag-handle-outline"
                title={
                  v.inStock === false
                    ? "Sold out"
                    : busy
                      ? "Updating…"
                      : "Add to basket · " + amount(price, count)
                }
                disabled={busy || v.inStock === false}
                onPress={() => add(v.id, count)}
              />
            </View>
          </View>
        ) : (
          <Action title="View options" onPress={() => showWeb(path)} />
        )}
      </View>
    </View>
  );
}
