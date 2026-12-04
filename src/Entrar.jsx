import React, { useEffect, useRef, useState } from "react";
import { supabase, EMAIL_DO_DONO } from "./supa.js";

// Entrada: o mesmo login do Oink e do Ritmo (só o e-mail do Joel), pelo código de 6 números do e-mail.
// Uma vez por aparelho. Nada é lido antes de entrar.

const textoErro = (e) => {
  const m = String(e?.message || e || "").toLowerCase();
  if (!navigator.onLine || m.includes("fetch") || m.includes("network")) return "Sem internet agora. Confira a conexão e tente de novo.";
  if (m.includes("security purposes") || m.includes("rate") || e?.status === 429) return "Muitos pedidos seguidos. Espere um minutinho e tente de novo.";
  if (m.includes("expired") || m.includes("invalid") || m.includes("token")) return "Código errado ou vencido. Confira os números ou peça outro.";
  return "Não deu certo agora. Tente de novo em instantes.";
};

export function Porteiro({ children }) {
  const [sessao, setSessao] = useState(undefined); // undefined = conferindo
  useEffect(() => {
    let vivo = true;
    supabase.auth.getSession().then(({ data }) => vivo && setSessao(data?.session || null));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => vivo && setSessao(s || null));
    return () => { vivo = false; sub?.subscription?.unsubscribe(); };
  }, []);
  if (sessao === undefined) return <div className="entrada"><p className="sutil">Abrindo…</p></div>;
  if (!sessao) return <Entrar />;
  return children;
}

function Entrar() {
  const [etapa, setEtapa] = useState("email");
  const [codigo, setCodigo] = useState("");
  const [aviso, setAviso] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const campo = useRef(null);
  useEffect(() => { if (etapa === "codigo") campo.current?.focus(); }, [etapa]);

  const pedir = async () => {
    setAviso(""); setOcupado(true);
    try {
      const { error } = await supabase.auth.signInWithOtp({ email: EMAIL_DO_DONO, options: { shouldCreateUser: false } });
      if (error) throw error;
      setEtapa("codigo");
    } catch (e) { setAviso(textoErro(e)); } finally { setOcupado(false); }
  };
  const entrar = async (ev) => {
    ev?.preventDefault();
    const t = codigo.replace(/\D/g, "");
    if (t.length !== 6) { setAviso("Digite os 6 números do e-mail."); return; }
    setAviso(""); setOcupado(true);
    try {
      const { error } = await supabase.auth.verifyOtp({ email: EMAIL_DO_DONO, token: t, type: "email" });
      if (error) throw error;
    } catch (e) { setAviso(textoErro(e)); } finally { setOcupado(false); }
  };

  return (
    <div className="entrada">
      <img src="./icon-192.png" alt="" width="72" height="72" style={{ borderRadius: 18 }} />
      <h1>Demandas</h1>
      {etapa === "email" ? (
        <>
          <p className="sutil">Entre com o mesmo e-mail do Oink. Vai chegar um código de 6 números.</p>
          <button className="botao principal" onClick={pedir} disabled={ocupado}>{ocupado ? "Mandando…" : "Mandar o código"}</button>
        </>
      ) : (
        <form onSubmit={entrar} style={{ display: "contents" }}>
          <label className="sutil" htmlFor="codigo">Digite o código que chegou no seu e-mail</label>
          <input id="codigo" ref={campo} className="codigo" inputMode="numeric" autoComplete="one-time-code" maxLength={6}
            value={codigo} onChange={(e) => setCodigo(e.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="000000" />
          <button className="botao principal" type="submit" disabled={ocupado}>{ocupado ? "Entrando…" : "Entrar"}</button>
          <button type="button" className="botao leve" onClick={pedir} disabled={ocupado}>Mandar outro código</button>
        </form>
      )}
      {aviso && <p className="aviso-erro" role="alert">{aviso}</p>}
    </div>
  );
}
