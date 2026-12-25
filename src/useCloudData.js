import { useState, useEffect, useRef } from "react";
import { supabase } from "./supabase";
import { load, emptyData, today, KEY } from "./utils";

const read = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const download = (d) => {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify(d)], { type: "application/json" }));
  a.download = `unsynced-${today()}.json`;
  a.click();
};

export function useCloudData(userId) {
  const [data, setState] = useState(null);
  const [status, setStatus] = useState("جاري التحميل...");
  const ref = useRef({ data: null, rev: 0, dirty: false, saving: false, blocked: false });
  const key = `trade-cloud-${userId}`;

  const cache = () => {
    const { data, rev, dirty } = ref.current;
    write(key, { data, rev, dirty });
  };

  const push = async () => {
    const s = ref.current;
    if (s.saving || s.blocked || !s.dirty) return;
    s.saving = true;
    while (s.dirty) {
      const sent = s.data;
      setStatus("جاري الحفظ...");
      const { data: rows, error } = await supabase
        .from("app_data")
        .update({ data: sent, rev: s.rev + 1 })
        .eq("user_id", userId)
        .eq("rev", s.rev) // لا نكتب فوق تعديل من جهاز آخر
        .select("rev");
      if (error) { setStatus("غير متزامن، محفوظ على الجهاز وسنعيد المحاولة"); break; }
      if (!rows.length) {
        s.blocked = true;
        setStatus("البيانات تعدلت من مكان آخر، حدّث الصفحة");
        break;
      }
      s.rev += 1;
      s.dirty = s.data !== sent;
      cache();
      if (!s.dirty) setStatus("محفوظ أونلاين ✓");
    }
    s.saving = false;
  };

  const setData = (up) => {
    const s = ref.current;
    s.data = typeof up === "function" ? up(s.data) : up;
    if (!supabase) { setState(s.data); write(KEY, s.data); return; }
    s.dirty = true;
    setState(s.data);
    cache();
    push();
  };

  const start = (d, rev, dirty) => {
    Object.assign(ref.current, { data: { ...emptyData, ...d }, rev, dirty });
    setState(ref.current.data);
    cache();
    setStatus(dirty ? "غير متزامن" : "محفوظ أونلاين ✓");
    push();
  };

  useEffect(() => {
    if (!supabase) {
      ref.current.data = load();
      setState(ref.current.data);
      setStatus("محفوظ على هذا الجهاز فقط");
      return;
    }
    let off = false;
    (async () => {
      const local = read(key);
      const { data: row, error } = await supabase.from("app_data").select("data, rev").maybeSingle();
      if (off) return;
      if (error) {
        if (local) return start(local.data, local.rev, local.dirty);
        return setStatus("تعذّر التحميل. تأكد من النت وحدّث الصفحة");
      }
      if (!row) {
        const first = local?.data ?? load(); // ينقل بياناتك القديمة من المتصفح
        const res = await supabase.from("app_data").insert({ data: first });
        if (res.error) return setStatus("تعذّر إنشاء السجل: " + res.error.message);
        return start(first, 1, false);
      }
      if (local?.dirty && local.rev === row.rev) return start(local.data, row.rev, true);
      if (local?.dirty) {
        write(key + "-conflict", local.data);
        download(local.data);
        window.alert("في تعديلات على هذا الجهاز لم ترفع. نزّلناها كملف، وحمّلنا النسخة الأونلاين.");
      }
      start(row.data, row.rev, false);
    })();
    const timer = setInterval(push, 15000);
    window.addEventListener("online", push);
    return () => {
      off = true;
      clearInterval(timer);
      window.removeEventListener("online", push);
    };
  }, [userId]);

  return [data, setData, status];
}
