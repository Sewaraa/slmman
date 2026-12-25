import { exportReport } from "../report";
import { toast } from "../ui";
import { useState } from "react";
import { CATS, today, emptyData, priceFor } from "../utils";

export default function Prices({ data, patch, setData }) {
  const [date, setDate] = useState(today);
  const set = (cat, type, v) =>
    patch({
      prices: { ...data.prices, [date]: { ...data.prices[date], [cat]: { ...data.prices[date]?.[cat], [type]: v } } },
    });

  const exportData = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: "application/json" }));
    a.download = `backup-${today()}.json`;
    a.click();
    toast("تم تنزيل النسخة ✓");
  };
  const importData = async (e) => {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    try {
      const d = JSON.parse(await file.text());
      if (!Array.isArray(d.invoices)) throw new Error();
      setData({ ...emptyData, ...d });
      toast("تم استيراد النسخة ✓");
    } catch {
      toast("الملف غير صالح", "warn");
    }
  };

  return (
    <>
      <section>
        <h2>أسعار اليوم</h2>
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        {CATS.map(([k, name, color]) => (
          <div className="grid3" key={k}>
            <b style={{ color }}>{name}</b>
            {[["sale", "سعر المبيع"], ["buy", "سعر الشراء"]].map(([t, label]) => (
              <label key={t}>{label}
                <input inputMode="decimal" value={data.prices[date]?.[k]?.[t] ?? ""}
                  placeholder={priceFor(data, date, k, t)} onChange={(e) => set(k, t, e.target.value)} />
              </label>
            ))}
          </div>
        ))}
        <label>معنى رمز السعر
          <select value={data.divisor} onChange={(e) => patch({ divisor: Number(e.target.value) })}>
            <option value={1000}>8300 تعني 8.30</option>
            <option value={100}>8300 تعني 83</option>
            <option value={1}>8300 تعني 8300</option>
          </select>
        </label>
      </section>
      <section>
        <h2>نسخة احتياطية</h2>
        <button className="on" onClick={() => exportReport(data)}>تصدير تقرير واضح</button>
        <button onClick={exportData}>نسخة للاسترجاع</button>
        <label>استيراد (يستبدل كل البيانات الحالية) <input type="file" accept=".json" onChange={importData} /></label>
      </section>
    </>
  );
}
