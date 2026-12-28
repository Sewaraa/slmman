import { toast, Confirm } from "../ui";
import { useState } from "react";
import { uid, today, num, money, invTotal, balanceText, newDraft } from "../utils";

let lastOpen = ""; // ليرجع لنفس صفحة الزبون بعد الفاتورة

export default function Customers({ data, patch, edit }) {
  const [open, setOpenState] = useState(lastOpen);
  const [newName, setNewName] = useState("");
  const [rename, setRename] = useState(null);
  const [form, setForm] = useState(null); // دفعة جديدة أو تعديل دفعة

  const list = data.customers ?? [];
  const names = [...new Set([...list, ...data.invoices.map((i) => i.name), ...data.payments.map((p) => p.name)])];
  const setOpen = (name) => {
    lastOpen = name;
    setOpenState(name);
    setRename(null);
    setForm(null);
  };

  // موجب = عليه لإلك، سالب = إلو عليك
  const account = (name) => {
    const invs = data.invoices.filter((i) => i.name === name);
    const pays = data.payments.filter((p) => p.name === name);
    let total = 0, paid = 0, balance = 0;
    invs.forEach((i) => {
      const t = invTotal(i, data.divisor);
      total += t;
      paid += num(i.paid);
      balance += (i.type === "sale" ? 1 : -1) * (t - num(i.paid));
    });
    pays.forEach((p) => {
      paid += num(p.amount);
      balance -= (p.dir === "in" ? 1 : -1) * num(p.amount);
    });
    return { invs, pays, total, paid, balance };
  };

  const addCustomer = () => {
    const name = newName.trim();
    if (!name) return;
    if (!names.includes(name)) patch({ customers: [...list, name] });
    setNewName("");
    setOpen(name);
  };

  const saveName = () => {
    const name = rename.trim();
    if (!name || name === open) return setRename(null);
    if (names.includes(name)) return toast("في زبون بنفس الاسم", "warn");
    const swap = (x) => (x.name === open ? { ...x, name } : x);
    patch({
      customers: [...list.filter((n) => n !== open), name],
      invoices: data.invoices.map(swap),
      payments: data.payments.map(swap),
    });
    setOpen(name);
  };

  const savePayment = () => {
    if (num(form.amount) <= 0) return toast("اكتب المبلغ", "warn");
    const exists = data.payments.some((p) => p.id === form.id);
    patch({ payments: exists ? data.payments.map((p) => (p.id === form.id ? form : p)) : [...data.payments, form] });
    setForm(null);
    toast("انحفظت الدفعة ✓");
  };

  const remove = (key, id) => {
    toast("تم الحذف");
    // يبقى الزبون موجود حتى لو انحذفت كل حركاته
    patch({ [key]: data[key].filter((x) => x.id !== id), customers: [...new Set([...list, open])] });
  };

  const removeCustomer = () => {
    toast("تم حذف الزبون");
    patch({
      customers: list.filter((n) => n !== open),
      invoices: data.invoices.filter((i) => i.name !== open),
      payments: data.payments.filter((p) => p.name !== open),
    });
    setOpen("");
  };

  if (!names.includes(open))
    return (
      <section>
        <h2>الزبائن</h2>
        <div className="row">
          <input placeholder="ابحث أو اكتب اسم زبون جديد" value={newName} onChange={(e) => setNewName(e.target.value)} />
          <button className="on" onClick={addCustomer}>إضافة زبون</button>
        </div>
        {names.filter((n) => n.includes(newName.trim())).map((n) => (
          <button className="wide" key={n} onClick={() => setOpen(n)}>
            <b>{n}</b> <span>{balanceText(account(n).balance)}</span>
          </button>
        ))}
      </section>
    );

  const a = account(open);
  return (
    <section>
      <button onClick={() => setOpen("")}>رجوع للزبائن</button>
      {rename === null ? (
        <h2>{open}</h2>
      ) : (
        <div className="row">
          <input value={rename} onChange={(e) => setRename(e.target.value)} />
          <button className="on" onClick={saveName}>حفظ</button>
          <button onClick={() => setRename(null)}>إلغاء</button>
        </div>
      )}
      <p className="big">الرصيد: {balanceText(a.balance)}</p>
      <p>مجموع الفواتير: {money(a.total)} | الواصل والمدفوع: {money(a.paid)}</p>

      {Math.abs(a.balance) > 0.005 && (
        <div className="actions">
          <button className="on" onClick={() => setForm({ id: uid(), name: open, date: today(), dir: a.balance > 0 ? "in" : "out", amount: String(Math.round(Math.abs(a.balance) * 100) / 100) })}>
            {a.balance > 0 ? "عطاني مصاري" : "دفعتلو"} (الباقي أو جزء منه)
          </button>
        </div>
      )}

      <div>
        <button className="on" onClick={() => edit({ ...newDraft(), name: open })}>+ فاتورة مبيع</button>
        <button className="on" onClick={() => edit({ ...newDraft(), name: open, type: "buy" })}>+ فاتورة شراء</button>
        <button onClick={() => setForm({ id: uid(), name: open, dir: "in", amount: "", date: today() })}>+ دفعة</button>
        <button onClick={() => setRename(open)}>تعديل الاسم</button>
        <Confirm onYes={removeCustomer}>حذف الزبون مع كل حركاته</Confirm>
      </div>

      {form && (
        <div className="row">
          <select value={form.dir} onChange={(e) => setForm({ ...form, dir: e.target.value })}>
            <option value="in">قبضت منه</option>
            <option value="out">دفعتلو</option>
          </select>
          <input inputMode="decimal" placeholder="المبلغ" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
          <input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
          <button className="on" onClick={savePayment}>حفظ</button>
          <button onClick={() => setForm(null)}>إلغاء</button>
        </div>
      )}

      <h2>الفواتير</h2>
      {a.invs.map((i) => (
        <div className="item" key={i.id}>
          <span>{i.date} • {i.type === "sale" ? "مبيع" : "شراء"} • {money(invTotal(i, data.divisor))} (واصل {money(num(i.paid))})</span>
          <button onClick={() => edit(i)}>تعديل</button>
          <Confirm onYes={() => remove("invoices", i.id)}>حذف</Confirm>
        </div>
      ))}

      <h2>الدفعات</h2>
      {a.pays.map((p) => (
        <div className="item" key={p.id}>
          <span>{p.date} • {p.dir === "in" ? "قبضت منه" : "دفعتلو"} {money(num(p.amount))}</span>
          <button onClick={() => setForm(p)}>تعديل</button>
          <Confirm onYes={() => remove("payments", p.id)}>حذف</Confirm>
        </div>
      ))}
    </section>
  );
}
