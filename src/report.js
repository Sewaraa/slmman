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
const catQty = (inv, cat) =>
  inv.lines.filter((l) => l.cat === cat && !l.deduct).reduce((s, l) => s + num(l.qty), 0);

// PDF بسيط: كل صفحة صورة JPEG بمقاس A4
export function makePdf(images, w, h) {
  const enc = new TextEncoder();
  const parts = [], offsets = [];
  let size = 0;
  const push = (x) => { const b = typeof x === "string" ? enc.encode(x) : x; parts.push(b); size += b.length; };
  const obj = (id, ...body) => { offsets[id] = size; push(`${id} 0 obj\n`); body.forEach(push); push("\nendobj\n"); };
  push("%PDF-1.4\n");
  obj(1, "<</Type/Catalog/Pages 2 0 R>>");
  obj(2, `<</Type/Pages/Count ${images.length}/Kids[${images.map((_, i) => `${3 + i * 3} 0 R`).join(" ")}]>>`);
  images.forEach((jpg, i) => {
    const p = 3 + i * 3;
    const draw = "q 595 0 0 842 0 0 cm /I Do Q";
    obj(p, `<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Contents ${p + 1} 0 R/Resources<</XObject<</I ${p + 2} 0 R>>>>>>`);
    obj(p + 1, `<</Length ${draw.length}>>\nstream\n${draw}\nendstream`);
    obj(p + 2, `<</Type/XObject/Subtype/Image/Width ${w}/Height ${h}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${jpg.length}>>\nstream\n`, jpg, "\nendstream");
  });
  const xref = size;
  push(`xref\n0 ${offsets.length}\n0000000000 65535 f \n`);
  offsets.slice(1).forEach((o) => push(`${String(o).padStart(10, "0")} 00000 n \n`));
  push(`trailer\n<</Size ${offsets.length}/Root 1 0 R>>\nstartxref\n${xref}\n%%EOF`);
  return new Blob(parts, { type: "application/pdf" });
}

const W = 1240, H = 1754, M = 60;

// يرسم الجداول على صفحات: العمود الأول من اليمين
function drawPages(sections) {
  const pages = [];
  let x, y;
  const newPage = () => {
    const c = document.createElement("canvas");
    c.width = W; c.height = H;
    x = c.getContext("2d");
    x.fillStyle = "#fff";
    x.fillRect(0, 0, W, H);
    x.direction = "rtl";
    x.textAlign = "right";
    pages.push(c);
    y = M;
  };
  const wrap = (text, width) => {
    const lines = [""];
    String(text ?? "").split(" ").forEach((word) => {
      const i = lines.length - 1;
      const next = lines[i] ? `${lines[i]} ${word}` : word;
      if (lines[i] && x.measureText(next).width > width) lines.push(word);
      else lines[i] = next;
    });
    return lines;
  };
  const row = (cells, widths, head) => {
    x.font = `${head ? "bold " : ""}24px Tahoma`;
    const texts = cells.map((c, i) => wrap(c, widths[i] - 16));
    const height = Math.max(...texts.map((t) => t.length)) * 32 + 16;
    if (y + height > H - M) return false;
    let right = W - M;
    texts.forEach((lines, i) => {
      x.fillStyle = head ? "#e3efec" : "#fff";
      x.fillRect(right - widths[i], y, widths[i], height);
      x.strokeStyle = "#999";
      x.strokeRect(right - widths[i], y, widths[i], height);
      x.fillStyle = "#17302f";
      lines.forEach((l, n) => x.fillText(l, right - 8, y + 32 + n * 32, widths[i] - 16));
      right -= widths[i];
    });
    y += height;
    return true;
  };

  newPage();
  x.font = "bold 40px Tahoma";
  x.fillStyle = "#0f6b62";
  x.fillText(`تقرير ${today()}`, W - M, y + 36);
  y += 80;
  sections.forEach(([title, head, rows, weights]) => {
    const w = weights ?? head.map(() => 1);
    const sum = w.reduce((a, b) => a + b, 0);
    const widths = w.map((v) => ((W - 2 * M) * v) / sum);
    if (y > H - M - 200) newPage();
    x.font = "bold 30px Tahoma";
    x.fillStyle = "#0f6b62";
    x.fillText(title, W - M, y + 34);
    y += 52;
    row(head, widths, true);
    rows.forEach((r) => {
      if (!row(r, widths)) { newPage(); row(head, widths, true); row(r, widths); }
    });
    y += 28;
  });
  return pages;
}

export async function exportReport(data) {
  const s = summary(data);
  const info = stockInfo(data);
  const sections = [
    ["المصاري", ["معي", "إلي عند الناس", "عليّ للناس"], [[money(s.cash), money(s.owedToMe), money(s.iOwe)]]],
    ["الربح", ["ربح البضاعة", "مصروف الشغل", "الصافي"], [[money(info.gross), money(info.spent), money(info.net)]]],
    ["الزبائن", ["الاسم", "الرصيد"], s.people.map(([n, v]) => [n, balanceText(v)])],
    ["المخزون", ["الصنف", "اشتريت", "بعت", "الموجود", "السعر المكسر", "الربح"],
      info.cats.map((c) => [c.name, fmt(c.bought), fmt(c.sold), fmt(c.qty), c.avg === null ? "-" : fmt(c.avg), money(c.profit)])],
    ["مصروف الشغل", ["التاريخ", "البيان", "المبلغ"], (data.expenses ?? []).map((e) => [e.date, e.note, money(num(e.amount))]), [1, 2, 1]],
    ["الفواتير", ["التاريخ", "الاسم", "النوع", "الأصناف", "الإجمالي", "الواصل"],
      data.invoices.map((i) => [i.date, i.name, i.type === "sale" ? "مبيع" : "شراء",
        CATS.filter(([k]) => catQty(i, k)).map(([k, n]) => `${n} ${fmt(catQty(i, k))}`).join("، "),
        money(invTotal(i, data.divisor)), money(num(i.paid))]), [1.2, 1.2, 0.7, 2, 1.1, 1.1]],
    ["الدفعات", ["التاريخ", "الاسم", "النوع", "المبلغ"],
      data.payments.map((p) => [p.date, p.name, p.dir === "in" ? "قبضت منه" : "دفعتلو", money(num(p.amount))])],
  ];
  const images = [];
  for (const c of drawPages(sections)) {
    const blob = await new Promise((done) => c.toBlob(done, "image/jpeg", 0.9));
    images.push(new Uint8Array(await blob.arrayBuffer()));
  }
  const file = new File([makePdf(images, W, H)], `report-${today()}.pdf`, { type: "application/pdf" });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return; }
    catch (e) { if (e.name === "AbortError") return; }
  }
  download(file, file.name);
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
