import { money, balanceText } from "../utils";
import { summary } from "../report";

export default function Money({ data, patch }) {
  const s = summary(data);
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
        <p>قبضت: {money(s.inn)} | دفعت: {money(s.out)}</p>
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
