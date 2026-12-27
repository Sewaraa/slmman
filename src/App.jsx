import { useState, useEffect } from "react";
import { newDraft } from "./utils";
import { supabase } from "./supabase";
import { useCloudData } from "./useCloudData";
import { Toaster } from "./ui";
import Money from "./pages/Money";
import Login from "./pages/Login";
import Prices from "./pages/Prices";
import Invoice from "./pages/Invoice";
import Customers from "./pages/Customers";
import Stock from "./pages/Stock";
import "./styles.css";

export default function App() {
  const [session, setSession] = useState(undefined);
  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);
  if (!supabase) return <Shop userId="local" />;
  if (session === undefined) return <Loader />;
  return session ? <Shop key={session.user.id} userId={session.user.id} /> : <Login />;
}

function Shop({ userId }) {
  const [data, setData, status] = useCloudData(userId);
  const [tab, setTab] = useState("invoice");
  const [draft, setDraft] = useState(newDraft);

  if (!data) return <Loader text={status} />;

  const patch = (p) => setData((d) => ({ ...d, ...p }));
  const edit = (inv) => { setDraft(inv); setTab("invoice"); };
  const tabs = [["prices", "أسعار اليوم"], ["invoice", "فاتورة"], ["customers", "الزبائن"], ["stock", "المخزون"], ["money", "المصاري"]];

  return (
    <div className="app" dir="rtl">
      <Toaster />
      <h1 className="hello">أهلين معلم سلمان الرهيجة 👋</h1>
      <nav className="no-print">
        {tabs.map(([k, t]) => (
          <button key={k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>{t}</button>
        ))}
      </nav>
      <p className="no-print" role="status">
        {status} {supabase && <button onClick={() => supabase.auth.signOut()}>خروج</button>}
      </p>
      {tab === "prices" && <Prices data={data} patch={patch} setData={setData} />}
      {tab === "invoice" && <Invoice data={data} patch={patch} draft={draft} setDraft={setDraft} />}
      {tab === "customers" && <Customers data={data} patch={patch} edit={edit} />}
      {tab === "money" && <Money data={data} patch={patch} />}
      {tab === "stock" && <Stock data={data} patch={patch} />}
    </div>
  );
}

function Loader({ text = "جاري التحميل..." }) {
  return (
    <div className="loader" dir="rtl">
      <div className="spinner" />
      <h1>أهلين معلم سلمان الرهيجة 👋</h1>
      <p role="status">{text}</p>
    </div>
  );
}
