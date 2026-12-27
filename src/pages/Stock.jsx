import { num, fmt, money, stockInfo } from "../utils";

export default function Stock({ data, patch }) {
  const field = (key, cat, label) => (
    <label>{label}
      <input inputMode="decimal" value={data[key]?.[cat] ?? ""}
        onChange={(e) => patch({ [key]: { ...data[key], [cat]: e.target.value } })} />
    </label>
  );

  return stockInfo(data).cats.map((c) => (
    <section key={c.cat} style={{ borderInlineStart: `6px solid ${c.color}` }}>
      <h2 style={{ color: c.color }}>{c.name}</h2>
      <p className="big">الموجود: {fmt(num(c.qty))}</p>
      <p>اشتريت: {fmt(c.bought)} | بعت: {fmt(c.sold)}</p>
      <p>السعر المكسر: <b>{c.avg === null ? "—" : fmt(c.avg)}</b></p>
      <p className={c.profit < 0 ? "due" : "done"}>ربح المبيع: <bdi>{money(c.profit)}</bdi></p>
      {c.unknown > 0 && <p className="due">في {fmt(c.unknown)} مبيعة بدون سعر شراء، ربحها غير محسوب</p>}
      <div className="row">
        {field("opening", c.cat, "رصيد أول المدة")}
        {field("openingPrice", c.cat, "سعر تكلفته")}
      </div>
    </section>
  ));
}
