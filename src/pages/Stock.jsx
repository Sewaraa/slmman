import { CATS, num, fmt } from "../utils";

export default function Stock({ data, patch }) {
  return CATS.map(([cat, name, color]) => {
    // الكمية كاملة: الخصم للسعر فقط ولا يؤثر على المخزون
    const moves = data.invoices
      .map((i) => ({
        id: i.id,
        date: i.date,
        who: i.name,
        type: i.type,
        qty: i.lines.filter((l) => l.cat === cat && !l.deduct).reduce((s, l) => s + num(l.qty), 0),
      }))
      .filter((m) => m.qty);
    const total = (type) => moves.filter((m) => m.type === type).reduce((s, m) => s + m.qty, 0);
    const bought = total("buy");
    const sold = total("sale");

    return (
      <section key={cat} style={{ borderInlineStart: `6px solid ${color}` }}>
        <h2 style={{ color }}>{name}</h2>
        <label>رصيد أول المدة
          <input inputMode="decimal" value={data.opening[cat] ?? ""}
            onChange={(e) => patch({ opening: { ...data.opening, [cat]: e.target.value } })} />
        </label>
        <p>اشتريت: {fmt(bought)} | بعت: {fmt(sold)}</p>
        <p className="big">الموجود: {fmt(num(data.opening[cat]) + bought - sold)}</p>
        {moves.map((m) => (
          <div className="item" key={m.id}>
            <span>{m.date} • {m.who} • {m.type === "buy" ? "شراء" : "مبيع"}</span>
            <b>{fmt(m.qty)}</b>
          </div>
        ))}
      </section>
    );
  });
}
