import React, { useEffect, useRef, useState } from "react";
import {
  FlatList,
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
  const hero =
    home && !query.search && !query.categorySlug && !query.productType;
  function chip(
    title: string,
    active: boolean,
    press: () => void,
    key: string,
  ) {
    return (
      <Pressable
        key={key}
        style={[s.chip, active && { backgroundColor: ink }]}
        onPress={press}
      >
        <Text
          style={[s.strong, { fontSize: 14, color: active ? "white" : ink }]}
        >
          {title}
        </Text>
      </Pressable>
    );
  }
  const top = (
    <View style={{ gap: 16, marginBottom: 16 }}>
      <View style={s.search}>
        <Ionicons name="search" color={muted} size={20} />
        <TextInput
          style={{ flex: 1, fontSize: 16, color: ink, height: 48 }}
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
            hitSlop={10}
            onPress={() => setSearch("")}
            accessibilityLabel="Clear search"
          >
            <Ionicons name="close-circle" size={19} color={muted} />
          </Pressable>
        )}
      </View>
      {hero && (
        <LinearGradient
          colors={["#EBF6FF", "#C3DDFB"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={s.hero}
        >
          <Image
            source={require("../assets/study-edit.webp")}
            style={{
              position: "absolute",
              right: 0,
              bottom: 0,
              width: "85%",
              height: 205,
            }}
            contentFit="cover"
            contentPosition="right bottom"
          />
          <LinearGradient
            colors={["#E7F3FF", "#E7F3FF00"]}
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              top: 0,
              height: 128,
            }}
          />
          <LinearGradient
            colors={["#E7F3FF", "#E7F3FF00"]}
            start={{ x: 0.16, y: 0 }}
            end={{ x: 0.69, y: 0 }}
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              top: 0,
              bottom: 0,
            }}
          />
          <Text style={s.tag}>The study edit</Text>
          <Text
            style={[
              s.title,
              { fontSize: width < 365 ? 29 : 35, letterSpacing: -1.5 },
            ]}
          >
            Study in style.
          </Text>
          <Text
            style={[
              s.body,
              { maxWidth: 155, marginBottom: 8, color: "#385171" },
            ]}
          >
            Books, study notes and everyday tech.
          </Text>
          <Action title="Shop now" icon="arrow-forward" onPress={shop} />
        </LinearGradient>
      )}
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        {chip(
          "All",
          !query.categorySlug && !query.productType,
          () => update({ search: query.search }),
          "all",
        )}
        {chip(
          "Study notes",
          false,
          () => showWeb("/store/ilm-ai-notes"),
          "notes",
        )}
        {categories
          .filter((c) => c.slug !== "notes")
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
            ),
          )}
        {chip(
          "Software",
          query.productType === "app",
          () =>
            update({ ...query, categorySlug: undefined, productType: "app" }),
          "apps",
        )}
        {chip(
          "International",
          false,
          () => showWeb("/international"),
          "international",
        )}
      </ScrollView>
      <View style={[s.row, { justifyContent: "space-between" }]}>
        <Text style={[s.head, { flex: 1 }]} numberOfLines={1}>
          {query.search
            ? "Results"
            : hero
              ? "New arrivals"
              : (categories.find((c) => c.slug === query.categorySlug)?.name ??
                (query.productType ? "Software" : "Shop all"))}
        </Text>
        {hero ? (
          <Pressable hitSlop={10} onPress={shop}>
            <Text style={s.link}>View all ›</Text>
          </Pressable>
        ) : (
          <Pressable
            hitSlop={10}
            onPress={() =>
              update({
                ...query,
                sort:
                  query.sort === "price_asc"
                    ? "price_desc"
                    : query.sort === "price_desc"
                      ? "newest"
                      : "price_asc",
              })
            }
          >
            <Text style={s.link}>
              {query.sort === "price_asc"
                ? "Price ↑"
                : query.sort === "price_desc"
                  ? "Price ↓"
                  : "Newest ⇅"}
            </Text>
          </Pressable>
        )}
      </View>
    </View>
  );
  return (
    <FlatList
      key={cols}
      ref={list}
      contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 25 }}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      data={products}
      numColumns={cols}
      keyExtractor={(p) => p.id}
      columnWrapperStyle={{ gap: 12 }}
      ListHeaderComponent={top}
      refreshing={loading && !!products.length && page === 1}
      onRefresh={() => {
        setPage(1);
        refresh((n) => n + 1);
      }}
      renderItem={({ item: p }) => {
        const liked = saved.includes(p.id);
        const price = chosen(p)?.price ?? p.basePrice;
        return (
          <View
            style={[s.card, { width: (width - 32 - 12 * (cols - 1)) / cols }]}
          >
            <Pressable
              onPress={() => open(p)}
              accessibilityRole="button"
              accessibilityLabel={p.title}
            >
              <Photo item={p} />
              <View style={{ padding: 11, gap: 6 }}>
                <Text style={s.mini} numberOfLines={1}>
                  {p.categories[0]?.name ?? p.productType}
                </Text>
                <Text
                  style={[s.strong, { minHeight: 40, lineHeight: 20 }]}
                  numberOfLines={2}
                >
                  {p.title}
                </Text>
                <Text style={[s.strong, { color: blue }]}>{amount(price)}</Text>
              </View>
            </Pressable>
            <View style={{ position: "absolute", right: 7, top: 7 }}>
              <Circle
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
}: {
  item: Product;
  save: () => void;
  saved: boolean;
  add: (id: string, n: number) => void;
  showWeb: (p: string) => void;
  busy: boolean;
}) {
  const [product, set] = useState(item);
  const [vid, select] = useState(chosen(item)?.id);
  const [count, change] = useState(1);
  const [photo, index] = useState(0);
  const path = "/store/" + encodeURIComponent(item.slug);
  useEffect(() => {
    const ac = new AbortController();
    catalog<Product>(
      "/api/products/" + encodeURIComponent(item.slug),
      ac.signal,
    )
      .then((p) => {
        if (p.id === item.id) set(p);
      })
      .catch(() => {});
    return () => ac.abort();
  }, [item.slug]);
  const v = product.variants.find((x) => x.id === vid) ?? chosen(product);
  const price = v?.price ?? product.basePrice;
  return (
    <ScrollView contentContainerStyle={s.pad}>
      <View style={{ width: "100%", maxWidth: 460, alignSelf: "center" }}>
        <Photo
          item={
            product.media[photo]
              ? { ...product, media: [product.media[photo]] }
              : product
          }
        />
        <View style={{ position: "absolute", right: 12, top: 12 }}>
          <Circle
            icon={saved ? "heart" : "heart-outline"}
            label="Wishlist"
            red={saved}
            onPress={save}
          />
        </View>
      </View>
      {product.media.length > 1 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {product.media.map((image, i) => (
            <Pressable
              key={i}
              onPress={() => index(i)}
              style={{
                width: 65,
                marginRight: 8,
                borderRadius: 20,
                borderWidth: 2,
                borderColor: photo === i ? blue : "transparent",
              }}
            >
              <Photo item={{ ...product, media: [image] }} />
            </Pressable>
          ))}
        </ScrollView>
      )}
      <Text style={s.tag}>
        {product.categories[0]?.name ?? product.productType}
      </Text>
      <Text style={s.head}>{product.title}</Text>
      <View style={s.row}>
        <Text style={[s.head, { color: blue }]}>{amount(price)}</Text>
        {product.compareAtPrice &&
          product.compareAtPrice.amountMinor > price.amountMinor && (
            <Text style={[s.body, { textDecorationLine: "line-through" }]}>
              {amount(product.compareAtPrice)}
            </Text>
          )}
      </View>
      {product.variants.length > 1 && (
        <View style={[s.row, { flexWrap: "wrap" }]}>
          {product.variants.map((x) => (
            <Pressable
              key={x.id}
              onPress={() => select(x.id)}
              style={[
                s.chip,
                {
                  borderColor: x.id === v?.id ? blue : "white",
                  borderWidth: 1,
                },
              ]}
            >
              <Text style={s.strong}>{x.name}</Text>
            </Pressable>
          ))}
        </View>
      )}
      {v && ["book", "physical"].includes(product.productType) ? (
        <>
          <View style={s.row}>
            <Circle
              label="Decrease quantity"
              icon="remove"
              onPress={() => change(Math.max(count - 1, 1))}
            />
            <Text style={s.strong}>{count}</Text>
            <Circle
              label="Increase quantity"
              icon="add"
              onPress={() => change(Math.min(count + 1, 99))}
            />
            <Text style={s.mini}>
              {v.inStock === false ? "Sold out" : v.inStock ? "In stock" : ""}
            </Text>
          </View>
          <Action
            title={
              v.inStock === false
                ? "Sold out"
                : busy
                  ? "Updating…"
                  : "Add to basket · " + amount(price, count)
            }
            icon="bag-outline"
            disabled={busy || v.inStock === false}
            onPress={() => add(v.id, count)}
          />
        </>
      ) : (
        <Action title="View options" onPress={() => showWeb(path)} />
      )}
      {!!product.description && (
        <Text style={s.body}>
          {product.description.replace(/<[^>]*>/g, " ").trim()}
        </Text>
      )}
      <Action
        soft
        title="Reviews & full details"
        onPress={() => showWeb(path)}
      />
    </ScrollView>
  );
}
