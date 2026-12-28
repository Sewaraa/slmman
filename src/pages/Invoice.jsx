import { useState } from "react";
import { shareInvoice } from "../report";
import { CATS, uid, num, money, lineTotal, divOf, invTotal, newDraft, priceFor } from "../utils";
import { toast, Confirm } from "../ui";

export default function Invoice({ data, patch, draft, setDraft }) {
  const set = (p) => setDraft((d) => ({ ...d, ...p }));
  const daily = (cat) => priceFor(data, draft.date, cat, draft.type);
  const div = data.divisor;
  const [picked, setPicked] = useState(["red", "yellow", "manjour"]);
  const used = (cat) => draft.lines.some((l) => l.cat === cat);
  const toggle = (cat) => setPicked(picked.includes(cat) ? picked.filter((c) => c !== cat) : [...picked, cat]);

  const blank = (cat) => ({ id: "new-" + cat, cat, qty: "", off: "", price: daily(cat) });
  const edit = (line, field, value) => {
    if (line.id.startsWith("new-")) set({ lines: [...draft.lines, { ...line, id: uid(), [field]: value }] });
    else set({ lines: draft.lines.map((l) => (l.id === line.id ? { ...l, [field]: value } : l)) });
  };
  const remove = (id) => set({ lines: draft.lines.filter((l) => l.id !== id) });
  const addRow = (cat) => {
    const rows = draft.lines.some((l) => l.cat === cat) ? [] : [{ ...blank(cat), id: uid() }];
    set({ lines: [...draft.lines, ...rows, { ...blank(cat), id: uid() }] });
  };

  const saved = data.invoices.find((i) => i.id === draft.id);
  const clean = saved && JSON.stringify(saved) === JSON.stringify(draft);
  const save = () => {
    const lines = draft.lines.filter((l) => num(l.qty) || num(l.off));
    if (!draft.name.trim() || !lines.length) return toast("اكتب الاسم والكمية", "warn");
    if (lines.some((l) => !num(l.price))) return toast("في صنف بدون سعر", "warn");
    const inv = { ...draft, name: draft.name.trim(), lines };
    patch({ invoices: saved ? data.invoices.map((i) => (i.id === inv.id ? inv : i)) : [...data.invoices, inv] });
    setDraft(inv);
    toast("انحفظت الفاتورة ✓");
  };
  const total = invTotal(draft, div);
  const rest = total - num(draft.paid);
  const names = [...new Set([...(data.customers ?? []), ...data.invoices.map((i) => i.name)])];

  const typed = draft.name.trim();
  const matches = typed && !names.includes(typed) ? names.filter((n) => n.includes(typed)).slice(0, 6) : [];

  const field = (line, key, label) => (
    <label>{label}
      <input inputMode="decimal" value={line[key] ?? ""} onChange={(e) => edit(line, key, e.target.value)} />
    </label>
  );

  return (
    <>
      <section className={draft.type}>
        <div className="row no-print">
          <button className={draft.type === "sale" ? "on" : ""} onClick={() => set({ type: "sale" })}>مبيع</button>
          <button className={draft.type === "buy" ? "on buy-btn" : ""} onClick={() => set({ type: "buy" })}>شراء</button>
        </div>
        <label>اسم الزبون <input autoComplete="off" value={draft.name} onChange={(e) => set({ name: e.target.value })} /></label>
        {matches.length > 0 && (
          <div className="chips no-print">
            {matches.map((n) => <button key={n} onClick={() => set({ name: n })}>{n}</button>)}
          </div>
        )}
        <label>التاريخ <input type="date" value={draft.date} onChange={(e) => set({ date: e.target.value })} /></label>
      </section>

      <div className="chips no-print">
        {CATS.map(([cat, name]) => (
          <button key={cat} className={picked.includes(cat) || used(cat) ? "on" : ""} onClick={() => toggle(cat)}>{name}</button>
        ))}
      </div>

      {CATS.filter(([cat]) => picked.includes(cat) || used(cat)).map(([cat, name, color]) => {
        const mine = draft.lines.filter((l) => l.cat === cat);
        const rows = mine.length ? mine : [blank(cat)];
        return (
          <section key={cat} style={{ borderInlineStart: `6px solid ${color}` }}>
            <h2 style={{ color }}>{name}</h2>
            {rows.map((l) => {
              const gross = (num(l.qty) * num(l.price)) / divOf(cat, div);
              const off = (num(l.off) * num(l.price)) / divOf(cat, div);
              return (
                <div className="calc" key={l.id}>
                  {l.deduct ? (
                    <p>خصم: {l.qty} × {l.price} = {money(lineTotal(l, div))}</p>
                  ) : (
                    <>
                      <div className="row">{field(l, "qty", "الكمية")}{field(l, "price", "السعر")}</div>
                      {field(l, "off", "الخصم (كمية)")}
                      {num(l.qty) > 0 && (
                        <div className="result">
                          <p><span>{l.qty} × {l.price}</span><bdi>{money(gross)}</bdi></p>
                          {num(l.off) > 0 && <p className="due"><span>ناقص {l.off} × {l.price}</span><bdi>{money(off)}</bdi></p>}
                          <p className="big"><span>صافي {name}</span><bdi>{money(lineTotal(l, div))}</bdi></p>
                        </div>
                      )}
                    </>
                  )}
                  {mine.length > 1 && <button className="danger no-print" onClick={() => remove(l.id)}>حذف السطر</button>}
                </div>
              );
            })}
            <button className="no-print" onClick={() => addRow(cat)}>+ سطر {name} بسعر آخر</button>
          </section>
        );
      })}

      <section>
        <div className="totals">
          {num(draft.discount) > 0 && <p>خصم سابق <bdi>{money(num(draft.discount))}</bdi></p>}
          <p>الإجمالي <bdi>{money(total)}</bdi></p>
        </div>
        <label>الواصل ($) <input inputMode="decimal" value={draft.paid} onChange={(e) => set({ paid: e.target.value })} /></label>
        <div className="totals">
          <p className={rest > 0.005 ? "due" : "done"}>الباقي <bdi>{money(rest)}</bdi></p>
        </div>
        <div className="actions no-print">
          <button className={clean ? "success" : "on"} disabled={clean} onClick={save}>{clean ? "✓ محفوظة" : "حفظ الفاتورة"}</button>
          <button onClick={async () => {
            if (!draft.name.trim() || !draft.lines.some((l) => num(l.qty))) return toast("اكتب الاسم والكمية", "warn");
            if ((await shareInvoice(draft, div)) === "downloaded") toast("نزلت صورة الفاتورة، أرفقها بالواتساب");
          }}>إرسال واتساب</button>
          {!clean && draft.lines.length > 0
            ? <Confirm className="" onYes={() => setDraft(newDraft())}>فاتورة جديدة</Confirm>
            : <button onClick={() => setDraft(newDraft())}>فاتورة جديدة</button>}
        </div>
      </section>
    </>
  );
}
