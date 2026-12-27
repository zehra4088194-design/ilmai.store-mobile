export const SITE = "https://ilmai.store";
export const RELAY = SITE + "/api/mobile";
export const RETURN = "ilmaistore://auth/finish";
export type Money = { currency: string; amountMinor: number };
export type Variant = {
  id: string;
  name: string;
  isDefault: boolean;
  inStock?: boolean;
  price: Money;
};
export type Category = { id: string; name: string; slug: string };
export type Product = {
  id: string;
  slug: string;
  title: string;
  description?: string;
  productType: string;
  media: { url: string; isPrimary?: boolean }[];
  categories: Category[];
  basePrice: Money;
  compareAtPrice?: Money;
  deliveryFee?: Money;
  variants: Variant[];
};
export type Line = {
  id: string;
  quantity: number;
  productTitle: string;
  productSlug: string;
  variantName: string;
  productType: string;
  unitPrice: Money;
};
export type Cart = { items: Line[]; subtotal: Money };
export type Order = {
  id: string;
  orderNumber: string;
  total: Money;
  paymentStatus: string;
  fulfillmentStatus: string;
  status: string;
  createdAt: string;
  items: { productName: string; quantity: number }[];
};
export type Query = {
  search?: string;
  categorySlug?: string;
  sort?: "newest" | "price_asc" | "price_desc";
  productType?: string;
};
export function catalogPath(query: Query, page: number) {
  const params = new URLSearchParams({ page: String(page), pageSize: "20" });
  for (const [k, v] of Object.entries(query))
    if (v?.trim()) params.set(k, v.trim());
  return "/api/products?" + params.toString();
}
export function cashEligible(cart: Cart) {
  return (
    cart.subtotal.currency === "PKR" &&
    cart.items.length > 0 &&
    cart.items.every(
      (l) =>
        l.unitPrice.currency === "PKR" &&
        ["book", "physical"].includes(l.productType),
    )
  );
}
export function amount(m: Money, qty = 1) {
  return (
    m.currency +
    " " +
    new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(
      (qty * m.amountMinor) / 100,
    )
  );
}
export const chosen = (item: Product) =>
  item.variants.find((v) => v.isDefault) ?? item.variants[0];
// WebMessageListener on recent Android versions reports only the origin.
// WKWebView and the legacy Android bridge send the full document URL.
export function relaySource(raw: string) {
  return raw === SITE || raw === SITE + "/" || raw === RELAY;
}
export function storeURL(raw: string) {
  if (raw === SITE) return true;
  try {
    return (
      !/[\\\u0000-\u001f]/.test(raw) &&
      raw.startsWith(SITE + "/") &&
      new URL(raw).origin === SITE
    );
  } catch {
    return false;
  }
}
export function photo(item: Product) {
  const url = (item.media.find((i) => i.isPrimary) ?? item.media[0])?.url;
  return url?.startsWith("https://")
    ? url
    : url?.startsWith("/") && !url.startsWith("//")
      ? SITE + url
      : undefined;
}
export function readCallback(url: string, state: string) {
  const u = new URL(url);
  if (
    !url.startsWith(RETURN + "?") ||
    !/^[a-f0-9]{64}$/.test(state) ||
    u.searchParams.get("state") !== state ||
    u.searchParams.getAll("state").length !== 1
  )
    throw Error("Unexpected sign-in response. Please try again.");
  const code = u.searchParams.get("code");
  if (
    !code ||
    !/^[-a-zA-Z0-9_]{16,512}$/.test(code) ||
    u.searchParams.getAll("code").length !== 1 ||
    u.searchParams.has("error")
  )
    throw Error("Sign-in cancelled or expired.");
  return code;
}
export function googleURL(url: string) {
  const u = new URL(url);
  if (
    u.protocol !== "https:" ||
    !u.hostname.endsWith(".supabase.co") ||
    u.pathname !== "/auth/v1/authorize" ||
    u.searchParams.get("provider") !== "google" ||
    !u.searchParams.get("code_challenge") ||
    !u.searchParams.get("redirect_to")?.startsWith(SITE + "/auth/callback?")
  )
    throw Error("Invalid login address. Check Store configuration.");
  return url;
}
export function bridgeRequest(path: string, method: string) {
  const allowed: Record<string, RegExp> = {
    GET: /^\/api\/(cart|orders|wishlist|auth\/post-login-destination)$/,
    POST: /^\/api\/(cart|cart\/merge|wishlist|mobile)$/,
    PATCH: /^\/api\/cart$/,
    DELETE: /^\/api\/wishlist\/[a-f0-9-]{36}$/i,
  };
  return !!allowed[method]?.test(path) && !/[\r\n]/.test(path);
}
export async function catalog<T>(
  path: string,
  signal?: AbortSignal,
): Promise<T> {
  const r = await fetch(SITE + path, {
    signal,
    headers: { Accept: "application/json" },
  });
  if (!r.ok)
    throw Error("Store unavailable (" + r.status + "). Please try again.");
  return await r.json();
}
