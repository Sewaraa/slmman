import { useState, useEffect } from "react";

export const toast = (text, type = "ok") =>
  window.dispatchEvent(new CustomEvent("toast", { detail: { text, type } }));

export function Toaster() {
  const [t, setT] = useState(null);
  useEffect(() => {
    let timer;
    const on = (e) => {
      setT(e.detail);
      clearTimeout(timer);
      timer = setTimeout(() => setT(null), 3000);
    };
    window.addEventListener("toast", on);
    return () => window.removeEventListener("toast", on);
  }, []);
  return t && <div className={`toast no-print ${t.type}`} role="status">{t.text}</div>;
}

// زر خطر: ضغطة أولى للتحذير وثانية للتنفيذ
export function Confirm({ onYes, children, className = "danger" }) {
  const [ask, setAsk] = useState(false);
  useEffect(() => {
    if (!ask) return;
    const t = setTimeout(() => setAsk(false), 3000);
    return () => clearTimeout(t);
  }, [ask]);
  return (
    <button type="button" className={ask ? "asking" : className}
      onClick={() => { if (ask) onYes(); setAsk(!ask); }}>
      {ask ? "اضغط للتأكيد" : children}
    </button>
  );
}
