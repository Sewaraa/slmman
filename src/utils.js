export const CATS = [["red", "حمرا", "#b83a2e"], ["yellow", "صفرا", "#c79200"], ["manjour", "منجور", "#56737a"]];
export const CUR = "$";
export const KEY = "trade-app-v1";

export const uid = () => Math.random().toString(36).slice(2, 9);
export const today = () => new Date().toLocaleDateString("en-CA");
export const norm = (s) =>
  String(s ?? "")
    .replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d))
    .replace(/٫/g, ".")
    .replace(/,(?=\d{3}(\D|$))/g, "")
    .replace(/[,،](?=\d)/g, ".");
export const num = (s) => parseFloat(norm(s)) || 0;
export const fmt = (n) => (Math.round(n * 100) / 100).toLocaleString("en-US");
export const money = (n) => `${fmt(n)} ${CUR}`;
export const catName = (k) => CATS.find((c) => c[0] === k)?.[1] ?? k;

// divisor: السعر 8300 مع divisor = 1000 يعني 8.30
export const lineTotal = (l, div) => ((l.deduct ? -1 : 1) * (num(l.qty) - num(l.off)) * num(l.price)) / div;
export const invTotal = (inv, div) =>
  inv.lines.reduce((s, l) => s + lineTotal(l, div), 0) - num(inv.discount);
export const balanceText = (v) =>
  v > 0.005 ? `عليه ${money(v)}` : v < -0.005 ? `له ${money(-v)}` : "خالص";

export const emptyData = { divisor: 1000, prices: {}, opening: {}, invoices: [], payments: [] };
export const newDraft = () => ({ id: uid(), type: "sale", name: "", date: today(), lines: [], discount: "", paid: "" });

export function load() {
  try {
    return { ...emptyData, ...JSON.parse(localStorage.getItem(KEY)) };
  } catch {
    return emptyData;
  }
}

/* سعر اليوم، وإذا ما انحط يؤخذ آخر سعر قبله */
export function priceFor(data, date, cat, type) {
  const days = Object.keys(data.prices).filter((d) => d <= date).sort().reverse();
  for (const d of days) {
    const p = data.prices[d]?.[cat]?.[type];
    if (p) return p;
  }
  return "";
}
