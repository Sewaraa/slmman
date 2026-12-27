import { useState } from "react";
import { uid, today, num, money, balanceText, stockInfo } from "../utils";
import { summary } from "../report";
import { toast, Confirm } from "../ui";

export default function Money({ data, patch }) {
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [cur, setCur] = useState("usd");
  const [date, setDate] = useState(today);
  const s = summary(data);
  const p = stockInfo(data);
  const expenses = data.expenses ?? [];

  const add = () => {
    if (num(amount) <= 0) return toast("اكتب مبلغ المصروف", "warn");
    const rate = num(data.sypRate);
    if (cur === "syp" && rate <= 0) return toast("اكتب سعر الصرف أولاً", "warn");
    // المبلغ يُحفظ دائماً بالدولار، ومعه الأصل بالليرة وسعر الصرف وقتها
    const extra = cur === "syp" ? { amount: String(Math.round((num(amount) / rate) * 100) / 100), syp: num(amount), rate } : { amount };
    patch({ expenses: [...expenses, { id: uid(), date, note, ...extra }] });
    setAmount("");
    setNote("");
    toast("انحفظ المصروف ✓");
  };

  return (
    <>
      <section>
        <h2>المصاري</h2>
        <label>المبلغ الموجود معك قبل البرنامج
          <input inputMode="decimal" value={data.openingCash ?? ""} onChange={(e) => patch({ openingCash: e.target.value })} />
        </label>
        <div className="totals">
          <p>معي هلأ <bdi>{money(s.cash)}</bdi></p>
          <p className="done">إلي عند الناس <bdi>{money(s.owedToMe)}</bdi></p>
          <p className="due">عليّ للناس <bdi>{money(s.iOwe)}</bdi></p>
        </div>
      </section>
      <section>
        <h2>الربح</h2>
        <div className="totals">
          <p>ربح البضاعة <bdi>{money(p.gross)}</bdi></p>
          <p>مصروف الشغل <bdi>{money(p.spent)}</bdi></p>
          <p className={p.net < 0 ? "due" : "done"}>صافي الربح <bdi>{money(p.net)}</bdi></p>
        </div>
        {p.unknown && <p className="due">في مبيعات بدون سعر شراء، شوف صفحة المخزون</p>}
      </section>
      <section>
        <h2>مصروف الشغل</h2>
        <div className="row wrap">
          <label>المبلغ <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} /></label>
          <label>العملة
            <select value={cur} onChange={(e) => setCur(e.target.value)}>
              <option value="usd">دولار</option>
              <option value="syp">ليرة سورية</option>
            </select>
          </label>
          {cur === "syp" && (
            <label>سعر الدولار بالليرة
              <input inputMode="decimal" value={data.sypRate ?? ""} onChange={(e) => patch({ sypRate: e.target.value })} />
            </label>
          )}
          <label>على شو <input value={note} onChange={(e) => setNote(e.target.value)} /></label>
          <label>التاريخ <input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
        </div>
        {cur === "syp" && num(amount) > 0 && num(data.sypRate) > 0 && (
          <p className="big">يعادل {money(num(amount) / num(data.sypRate))}</p>
        )}
        <div className="actions"><button className="on" onClick={add}>حفظ المصروف</button></div>
        {expenses.map((e) => (
          <div className="item" key={e.id}>
            <span>{e.date} • {e.note || "مصروف"}{e.syp ? ` • ${e.syp.toLocaleString("en-US")} ل.س (صرف ${e.rate})` : ""}</span>
            <b>{money(num(e.amount))}</b>
            <Confirm onYes={() => patch({ expenses: expenses.filter((x) => x.id !== e.id) })}>حذف</Confirm>
          </div>
        ))}
      </section>
      <section>
        <h2>تفاصيل الأشخاص</h2>
        {s.people.map(([name, v]) => (
          <div className="item" key={name}><span>{name}</span><b>{balanceText(v)}</b></div>
        ))}
      </section>
    </>
  );
}
