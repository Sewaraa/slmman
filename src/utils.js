export const CATS = [["red", "حمرا", "#b83a2e"], ["yellow", "صفرا", "#c79200"], ["manjour", "منجور", "#56737a"],
  ["bagha", "باغة", "#2f7d4f"], ["mandarin", "مندرين", "#e0701b"], ["hard", "قاسي", "#5b4a8a"], ["soft", "طري", "#b8577f"],
  // العنصر الرابع 1 يعني السعر بالدولار للقطعة مباشرة
  ["batBig", "بطارية كبيرة", "#333f48", 1], ["batSmall", "بطارية صغيرة", "#7a8791", 1]];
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
export const divOf = (cat, div) => CATS.find((c) => c[0] === cat)?.[3] ?? div;
export const lineTotal = (l, div) =>
  ((l.deduct ? -1 : 1) * (num(l.qty) - num(l.off)) * num(l.price)) / divOf(l.cat, div);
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

// تكسير السعر (متوسط موزون) والربح، حسب ترتيب التاريخ والشراء قبل المبيع بنفس اليوم
export function stockInfo(data) {
  const invs = [...data.invoices].sort((a, b) => a.date.localeCompare(b.date) || (a.type === "buy" ? -1 : 1) - (b.type === "buy" ? -1 : 1));
  const cats = CATS.map(([cat, name, color]) => {
    const d = divOf(cat, data.divisor);
    let qty = num(data.opening[cat]), bought = 0, sold = 0, profit = 0, unknown = 0;
    let avg = num(data.openingPrice?.[cat]) ? num(data.openingPrice[cat]) / d : null;
    invs.forEach((i) => i.lines.filter((l) => l.cat === cat).forEach((l) => {
      const q = l.deduct ? 0 : num(l.qty) - (i.type === "buy" ?  num(l.off) :0);
      const amount = lineTotal(l, data.divisor);
      if (i.type === "buy") {
        const base = avg === null ? 0 : Math.max(qty, 0);
        if (base + q > 0) avg = (base * (avg ?? 0) + amount) / (base + q);
        bought += q;
        qty += q;
      } else {
        if (avg === null) unknown += q;
        else profit += amount - q * avg;
        sold += q;
        qty -= q;
      }
    }));
    return { cat, name, color, qty, bought, sold, profit, unknown, avg: avg === null || qty <= 0.005 ? null : avg * d };
  });
  const discounts = data.invoices.filter((i) => i.type === "sale").reduce((t, i) => t + num(i.discount), 0);
  const spent = (data.expenses ?? []).reduce((t, e) => t + num(e.amount), 0);
  const gross = cats.reduce((t, c) => t + c.profit, 0) - discounts;
  return { cats, gross, spent, net: gross - spent, unknown: cats.some((c) => c.unknown > 0) };
}

// حساب الشخص قبل هذه الفاتورة، ويبدأ من جديد كل ما تصفّر الحساب
export function previousAccount(data, inv) {
  const name = inv.name.trim();
  const sign = inv.type === "sale" ? 1 : -1;
  const at = data.invoices.findIndex((i) => i.id === inv.id);
  const events = [
    ...data.invoices
      .map((i, n) => ({ i, n }))
      .filter(({ i, n }) => i.name === name && i.id !== inv.id && (i.date < inv.date || (i.date === inv.date && (at < 0 || n < at))))
      .map(({ i }) => ({
        date: i.date, order: 0,
        change: (i.type === "sale" ? 1 : -1) * (invTotal(i, data.divisor) - num(i.paid)),
        paid: i.type === inv.type ? num(i.paid) : 0,
      })),
    ...data.payments
      .filter((p) => p.name === name && p.date <= inv.date)
      .map((p) => ({
        date: p.date, order: 1,
        change: (p.dir === "in" ? -1 : 1) * num(p.amount),
        paid: (p.dir === "in") === (inv.type === "sale") ? num(p.amount) : 0,
      })),
  ].sort((a, b) => a.date.localeCompare(b.date) || a.order - b.order);

  let balance = 0, paid = 0;
  events.forEach((e) => {
    balance += e.change;
    paid += e.paid;
    if (Math.abs(balance) < 0.005) { balance = 0; paid = 0; }
  });
  return { oldRest: sign * balance, oldPaid: paid };
}

export function accountRows(data, inv) {
  const sign = inv.type === "sale" ? 1 : -1;
  const total = invTotal(inv, data.divisor);
  const paid = num(inv.paid);
  const old = sign * previousAccount(data, inv).oldRest; // موجب = عليه لنا، سالب = له
  const net = old + sign * (total - paid);
  const netLabel = net > 0.005 ? "الباقي الصافي عليه" : net < -0.005 ? "الباقي الصافي له" : "الحساب خالص";
  return [
    ["حق هذه الفاتورة", money(total)],
    ["له من قبل", money(Math.max(-old, 0))],
    ["عليه من قبل لنا", money(Math.max(old, 0))],
    ["الواصل (دفعة)", money(paid)],
    [netLabel, money(Math.abs(net))],
  ];
}
