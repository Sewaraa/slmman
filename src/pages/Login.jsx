import { useState } from "react";
import { supabase } from "../supabase";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) setMsg("تعذّر الدخول: " + error.message);
  };

  return (
    <div className="app" dir="rtl">
      <section>
        <h2>تسجيل الدخول</h2>
        <form onSubmit={submit}>
          <label>الإيميل <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
          <label>كلمة السر <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required /></label>
          <button className="on">دخول</button>
        </form>
        <p role="status">{msg}</p>
      </section>
    </div>
  );
}
