import type { Money, Product } from "./store";
export function previousPrice(
  product: Pick<Product, "compareAtPrice">,
  current: Money,
) {
  const old = product.compareAtPrice;
  return old &&
    old.currency === current.currency &&
    old.amountMinor > current.amountMinor
    ? old
    : null;
}
export function categoryIcon(name: string) {
  if (/watch/i.test(name)) return "watch-outline";
  if (/book|notes/i.test(name)) return "book-outline";
  if (/test|exam/i.test(name)) return "document-text-outline";
  if (/stationery/i.test(name)) return "pencil-outline";
  if (/tech|electronic/i.test(name)) return "headset-outline";
  return "pricetag-outline";
}
