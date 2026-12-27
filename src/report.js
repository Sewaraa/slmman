import { CATS, num, money, fmt, invTotal, lineTotal, divOf, stockInfo, today, balanceText } from "./utils";

export function summary(data) {
  let cash = num(data.openingCash), inn = 0, out = 0;
  const bal = {};
  const move = (amount, incoming) => (incoming ? (inn += amount) : (out += amount));
  data.invoices.forEach((i) => {
    const sale = i.type === "sale";
    move(num(i.paid), sale);
    bal[i.name] = (bal[i.name] || 0) + (sale ? 1 : -1) * (invTotal(i, data.divisor) - num(i.paid));
  });
  data.payments.forEach((p) => {
    move(num(p.amount), p.dir === "in");
    bal[p.name] = (bal[p.name] || 0) - (p.dir === "in" ? 1 : -1) * num(p.amount);
  });
  const people = Object.entries(bal);
  (data.expenses ?? []).forEach((e) => (cash -= num(e.amount)));
  return {
    inn, out, cash: cash + inn - out, people,
    owedToMe: people.reduce((s, [, v]) => s + Math.max(v, 0), 0),
    iOwe: people.reduce((s, [, v]) => s + Math.max(-v, 0), 0),
  };
}

const download = (blob, name) => {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
};
const esc = (v) => String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;");
const table = (title, head, rows) =>
  `<h2>${title}</h2><table><tr>${head.map((h) => `<th>${h}</th>`).join("")}</tr>${rows
    .map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</table>`;
const catQty = (inv, cat) =>
  inv.lines.filter((l) => l.cat === cat && !l.deduct).reduce((s, l) => s + num(l.qty), 0);

export function exportReport(data) {
  const s = summary(data);
  const stock = CATS.map(([k, n]) => {
    const q = (type) => data.invoices.filter((i) => i.type === type).reduce((t, i) => t + catQty(i, k), 0);
    return [n, fmt(q("buy")), fmt(q("sale")), fmt(num(data.opening[k]) + q("buy") - q("sale"))];
  });
  const html = `<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><title>تقرير ${today()}</title>
<style>body{font-family:Tahoma,sans-serif;padding:16px}table{border-collapse:collapse;width:100%}th,td{border:1px solid #999;padding:6px;text-align:right}th{background:#e3efec}</style>
<h1>تقرير ${today()}</h1>` +
    table("المصاري", ["معي", "إلي عند الناس", "عليّ للناس"], [[money(s.cash), money(s.owedToMe), money(s.iOwe)]]) +
    table("الربح", ["ربح البضاعة", "مصروف الشغل", "الصافي"], [(({ gross, spent, net }) => [money(gross), money(spent), money(net)])(stockInfo(data))]) +
    table("تكسير السعر", ["الصنف", "السعر المكسر", "الربح"], stockInfo(data).cats.map((c) => [c.name, c.avg === null ? "-" : fmt(c.avg), money(c.profit)])) +
    table("مصروف الشغل", ["التاريخ", "البيان", "المبلغ"], (data.expenses ?? []).map((e) => [e.date, e.note, money(num(e.amount))])) +
    table("الزبائن", ["الاسم", "الرصيد"], s.people.map(([n, v]) => [n, balanceText(v)])) +
    table("المخزون", ["الصنف", "اشتريت", "بعت", "الموجود"], stock) +
    table("الفواتير", ["التاريخ", "الاسم", "النوع", ...CATS.map((c) => c[1]), "الإجمالي", "الواصل"],
      data.invoices.map((i) => [i.date, i.name, i.type === "sale" ? "مبيع" : "شراء",
        ...CATS.map(([k]) => fmt(catQty(i, k))), money(invTotal(i, data.divisor)), money(num(i.paid))])) +
    table("الدفعات", ["التاريخ", "الاسم", "النوع", "المبلغ"],
      data.payments.map((p) => [p.date, p.name, p.dir === "in" ? "قبضت منه" : "دفعتلو", money(num(p.amount))]));
  download(new Blob([html], { type: "text/html" }), `report-${today()}.html`);
}

// يرسم الفاتورة كصورة ويفتح المشاركة، أو ينزّلها إذا المشاركة غير مدعومة
export async function shareInvoice(inv, div) {
  const rows = [];
  inv.lines.filter((l) => num(l.qty) || num(l.off)).forEach((l) => {
    const name = CATS.find((c) => c[0] === l.cat)[1];
    const m = (q) => money((num(q) * num(l.price)) / divOf(l.cat, div));
    if (l.deduct) return rows.push([`خصم ${name} ${l.qty} × ${l.price}`, money(lineTotal(l, div))]);
    rows.push([`${name} ${l.qty} × ${l.price}`, m(l.qty)]);
    if (num(l.off)) rows.push([`خصم ${l.off} × ${l.price}`, "- " + m(l.off)]);
  });
  const total = invTotal(inv, div);
  if (num(inv.discount)) rows.push(["خصم", "- " + money(num(inv.discount))]);
  rows.push(["الإجمالي", money(total)], ["الواصل", money(num(inv.paid))], ["الباقي", money(total - num(inv.paid))]);

  const c = document.createElement("canvas");
  c.width = 800;
  c.height = 260 + rows.length * 60;
  const x = c.getContext("2d");
  x.fillStyle = "#fff";
  x.fillRect(0, 0, c.width, c.height);
  x.fillStyle = "#0f6b62";
  x.fillRect(0, 0, c.width, 110);
  const text = (t, px, y, align, font = "28px Tahoma", color = "#17302f") => {
    x.font = font; x.fillStyle = color; x.textAlign = align;
    x.direction = align === "left" ? "ltr" : "rtl";
    x.fillText(t, px, y);
  };
  text(`فاتورة ${inv.type === "sale" ? "مبيع" : "شراء"}`, 760, 70, "right", "bold 44px Tahoma", "#fff");
  text(`الاسم: ${inv.name}`, 760, 165, "right", "bold 30px Tahoma");
  text(inv.date, 40, 165, "left");
  rows.forEach(([label, value], i) => {
    const y = 240 + i * 60;
    const bold = i >= rows.length - 3 ? "bold 30px Tahoma" : undefined;
    x.fillStyle = "#d3dfdc";
    x.fillRect(40, y - 42, 720, 2);
    text(label, 760, y, "right", bold);
    text(value, 40, y, "left", bold);
  });

  const blob = await new Promise((done) => c.toBlob(done, "image/png"));
  const file = new File([blob], `invoice-${inv.date}.png`, { type: "image/png" });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return "shared"; }
    catch (e) { if (e.name === "AbortError") return "cancelled"; }
  }
  download(blob, file.name);
  return "downloaded";
}
