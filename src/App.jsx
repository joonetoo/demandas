import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AGENCIAS, ESTADOS_JOTA, alternar, estadoDoPedido, horaCurta, jotaDoCard, macAcordado, prazoInfo, textoPedido } from "./logica.js";
import { LINHA_MAC, LINHA_PEDIDOS, acrescentarPedido, lerLinha, lerQuadros } from "./nuvem.js";

// Guardado só neste aparelho: a seleção e a fala sobrevivem a fechar a página antes de mandar.
const LOCAL = { quadros: "demandas-quadros-cache", selecao: "demandas-selecao", fala: "demandas-fala", pendente: "demandas-pendente", abertas: "demandas-abertas" };
const ler = (k, padrao) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : padrao; } catch { return padrao; } };
const guardar = (k, v) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch { /* ok */ } };
const DESFAZER_S = 10;

const ehCelular = () => window.matchMedia("(max-width: 899px)").matches;
function useCelular() {
  const [c, setC] = useState(ehCelular);
  useEffect(() => {
    const m = window.matchMedia("(max-width: 899px)");
    const f = () => setC(m.matches);
    m.addEventListener("change", f);
    return () => m.removeEventListener("change", f);
  }, []);
  return c;
}

// Microfone que vira texto na hora (Chrome no Mac e no Android, em português).
function useDitado(onTexto) {
  const Rec = typeof window !== "undefined" ? window.SpeechRecognition || window.webkitSpeechRecognition : null;
  const [ouvindo, setOuvindo] = useState(false);
  const [erro, setErro] = useState("");
  const rec = useRef(null);
  const querOuvir = useRef(false);
  const base = useRef("");
  const finais = useRef("");

  const parar = useCallback(() => { querOuvir.current = false; setOuvindo(false); try { rec.current?.stop(); } catch { /* ok */ } }, []);
  const comecar = useCallback((textoAtual) => {
    if (!Rec) { setErro("Este navegador não transcreve. Use o microfone do teclado na caixa de texto."); return; }
    setErro("");
    base.current = textoAtual ? textoAtual.replace(/\s*$/, " ") : "";
    finais.current = "";
    querOuvir.current = true;
    const r = new Rec();
    r.lang = "pt-BR"; r.continuous = true; r.interimResults = true;
    r.onresult = (ev) => {
      let prov = "";
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        const t = ev.results[i][0].transcript;
        if (ev.results[i].isFinal) finais.current += t.trim() + " ";
        else prov += t;
      }
      onTexto((base.current + finais.current + prov).replace(/\s+/g, " ").replace(/^\s/, ""));
    };
    r.onerror = (ev) => {
      if (ev.error === "not-allowed" || ev.error === "service-not-allowed") { setErro("O navegador não deixou usar o microfone. Libere o microfone para esta página."); parar(); }
      else if (ev.error === "network") { setErro("Sem internet para transcrever agora."); parar(); }
    };
    // o Chrome para sozinho depois de um silêncio: se você ainda está falando, liga de novo
    r.onend = () => {
      if (!querOuvir.current) return;
      base.current = (base.current + finais.current).replace(/\s*$/, " ");
      finais.current = "";
      try { r.start(); } catch { setOuvindo(false); querOuvir.current = false; }
    };
    rec.current = r;
    try { r.start(); setOuvindo(true); } catch { setErro("Não consegui ligar o microfone."); }
  }, [Rec, onTexto, parar]);
  useEffect(() => () => { querOuvir.current = false; try { rec.current?.stop(); } catch { /* ok */ } }, []);
  return { ouvindo, erro, comecar, parar, suportado: !!Rec };
}

const Icone = {
  mic: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg>,
  enviar: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 12 20 4l-6 16-3-7z" /></svg>,
  atualizar: <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 11a8 8 0 1 0-2.3 5.7" /><path d="M20 4v7h-7" /></svg>,
  x: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>,
  seta: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6" /></svg>,
  voltar: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m15 6-6 6 6 6" /></svg>,
  abrir: <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" /></svg>,
};

export default function App() {
  const celular = useCelular();
  const [quadros, setQuadros] = useState(() => ler(LOCAL.quadros, null));
  const [lendo, setLendo] = useState(false);
  const [erroQuadros, setErroQuadros] = useState("");
  const [mac, setMac] = useState(null);
  const [pedidos, setPedidos] = useState([]);
  const [selecao, setSelecao] = useState(() => ler(LOCAL.selecao, []));
  const [fala, setFala] = useState(() => ler(LOCAL.fala, ""));
  const [abertas, setAbertas] = useState(() => ler(LOCAL.abertas, {})); // seta de cada seção (lembrada no aparelho)
  const [lidos, setLidos] = useState({}); // cards com o texto aberto
  const [aba, setAba] = useState("tudo");
  const [folha, setFolha] = useState(false);
  const [envio, setEnvio] = useState(null); // { pedido, restam } durante os 10 s de desfazer
  const [aviso, setAviso] = useState(null); // { texto, tom, acao? }
  const [pendente, setPendente] = useState(() => ler(LOCAL.pendente, null)); // pedido que não saiu
  const ultimaLeitura = useRef(0);
  const rapidoAte = useRef(0); // depois de mandar, olha a fila a cada 5 s por 2 min (para ver o "entregue")

  useEffect(() => guardar(LOCAL.selecao, selecao), [selecao]);
  useEffect(() => guardar(LOCAL.abertas, abertas), [abertas]);
  useEffect(() => guardar(LOCAL.fala, fala), [fala]);
  useEffect(() => guardar(LOCAL.pendente, pendente), [pendente]);

  const ditado = useDitado(setFala);

  const lendoAgora = useRef(false);
  // auto = a leitura de fundo a cada 30 s: não gira o botão nem troca a tela se der erro uma vez
  const atualizarQuadros = useCallback(async (auto = false) => {
    if (lendoAgora.current) return;
    lendoAgora.current = true;
    if (!auto) { setLendo(true); setErroQuadros(""); }
    try {
      const q = await lerQuadros();
      setQuadros(q); guardar(LOCAL.quadros, q); setErroQuadros("");
      ultimaLeitura.current = Date.now();
    } catch (e) {
      if (auto) return;
      setErroQuadros(navigator.onLine ? "Não consegui ler os quadros agora. Mostrando a última leitura." : "Sem internet. Mostrando a última leitura.");
    } finally { lendoAgora.current = false; setLendo(false); }
  }, []);

  const atualizarFila = useCallback(async () => {
    const [m, p] = await Promise.all([lerLinha(LINHA_MAC), lerLinha(LINHA_PEDIDOS)]);
    if (m.ok) setMac(m.valor);
    if (p.ok) setPedidos(Array.isArray(p.valor?.pedidos) ? p.valor.pedidos : []);
  }, []);

  useEffect(() => {
    atualizarQuadros(); atualizarFila();
    const vis = () => {
      if (document.visibilityState !== "visible") return;
      atualizarFila();
      if (Date.now() - ultimaLeitura.current > 25000) atualizarQuadros(true);
    };
    let passo = 0;
    const t = setInterval(() => {
      passo++;
      if (document.visibilityState !== "visible") return;
      if (Date.now() < rapidoAte.current || passo % 6 === 0) atualizarFila();
      // quadros quase em tempo real: relê a cada 30 s enquanto a tela está na frente (pedido de 04/12/2026)
      if (passo % 6 === 0 && Date.now() - ultimaLeitura.current > 25000) atualizarQuadros(true);
    }, 5000);
    document.addEventListener("visibilitychange", vis);
    window.addEventListener("focus", vis);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", vis); window.removeEventListener("focus", vis); };
  }, [atualizarQuadros, atualizarFila]);

  // ---- mandar, com 10 s para desfazer ----
  const enviar = useCallback(async (pedido) => {
    setEnvio(null);
    setPendente(pedido);
    try {
      await acrescentarPedido(pedido);
      setPendente(null);
      setSelecao((s) => s.filter((c) => !pedido.cards.some((x) => x.id === c.id)));
      setFala("");
      setFolha(false);
      setAviso({ texto: "Pedido no ar. O Mac entrega ao Jota assim que pegar.", tom: "ok" });
      rapidoAte.current = Date.now() + 120000;
      atualizarFila();
    } catch (e) {
      setAviso({ texto: "Não consegui mandar. O pedido continua guardado aqui.", tom: "erro", acao: "tentar" });
    }
  }, [atualizarFila]);

  useEffect(() => {
    if (!envio) return;
    if (envio.restam <= 0) { enviar(envio.pedido); return; }
    const t = setTimeout(() => setEnvio((e) => (e ? { ...e, restam: e.restam - 1 } : e)), 1000);
    return () => clearTimeout(t);
  }, [envio, enviar]);

  // fechou ou escondeu a página no meio dos 10 s: manda na hora, para não perder
  useEffect(() => {
    const f = () => { if (document.visibilityState === "hidden" && envio) enviar(envio.pedido); };
    document.addEventListener("visibilitychange", f);
    window.addEventListener("pagehide", f);
    return () => { document.removeEventListener("visibilitychange", f); window.removeEventListener("pagehide", f); };
  }, [envio, enviar]);

  useEffect(() => {
    if (!aviso || aviso.tom === "erro") return;
    const t = setTimeout(() => setAviso(null), 6000);
    return () => clearTimeout(t);
  }, [aviso]);

  const mandar = () => {
    if (!selecao.length) { setAviso({ texto: "Escolha pelo menos um vídeo antes de mandar.", tom: "neutro" }); return; }
    if (ditado.ouvindo) ditado.parar();
    const quando = new Date();
    const aparelho = celular ? "celular" : "Mac";
    const pedido = { id: `p${quando.getTime()}`, criado: quando.toISOString(), aparelho, cards: selecao, fala: fala.trim(), texto: textoPedido({ cards: selecao, fala, quando, aparelho }) };
    setAviso(null);
    setEnvio({ pedido, restam: DESFAZER_S });
  };
  const desfazer = () => { setEnvio(null); setAviso({ texto: "Pedido desfeito. Nada foi mandado.", tom: "neutro" }); };

  // o texto do card não vai junto no pedido (o Jota abre o link); só deixa o pedido mais pesado
  const tocar = (card) => { if (envio) return; const { desc, ...leve } = card; setSelecao((s) => alternar(s, leve)); };
  const ordemDe = useMemo(() => new Map(selecao.map((c, i) => [c.id, i + 1])), [selecao]);
  const jota = mac?.jota ?? null;
  const acordado = macAcordado(mac);

  const colunas = quadros?.colunas ?? [];
  const contagem = (col) => col.secoes.reduce((n, s) => n + s.cards.filter((c) => !c.feito).length, 0);

  const cartao = (c) => {
    const n = ordemDe.get(c.id);
    const pz = prazoInfo(c.prazo);
    const j = jotaDoCard(c, jota);
    return (
      <li key={c.id}>
        <button className={`card${n ? " escolhido" : ""}${c.feito || j === "ok" ? " apagado" : ""}`} onClick={() => tocar(c)} aria-pressed={!!n}>
          <span className="bola" aria-hidden="true">{n || ""}</span>
          <span className="card-cli">{c.cli}</span>
          {c.tit && <span className="card-tit">{c.tit}</span>}
          <span className="chips">
            <span className={`chip${pz.urgente && !c.feito ? " urgente" : ""}`}>{c.feito ? "concluído" : pz.texto}</span>
            {c.alt && <span className="chip urgente">alteração</span>}
            {j && <span className={`chip tom-${ESTADOS_JOTA[j].tom}`}>{ESTADOS_JOTA[j].texto}</span>}
          </span>
        </button>
        {c.desc && (
          <button className="ler" aria-expanded={!!lidos[c.id]} onClick={() => setLidos((l) => ({ ...l, [c.id]: !l[c.id] }))}>
            <span className={`gira${lidos[c.id] ? " aberta" : ""}`}>{Icone.seta}</span>{lidos[c.id] ? "Esconder o que está escrito" : "Ver o que está escrito"}
          </button>
        )}
        {c.desc && lidos[c.id] && <p className="desc">{c.desc}</p>}
      </li>
    );
  };

  const coluna = (col, mostrarCabeca = true) => (
    <section className="coluna" key={col.ag} aria-label={col.nome}>
      {mostrarCabeca && (
        <div className="coluna-cabeca">
          <span className="ponto" style={{ background: AGENCIAS[col.ag]?.cor }} aria-hidden="true" />
          <h2>{col.nome}</h2>
          <span className="fonte">{col.fonte}</span>
          <a className="abrir" href={col.url} target="_blank" rel="noreferrer">Abrir {Icone.abrir}</a>
        </div>
      )}
      {col.erro && <p className="aviso-erro">{col.erro}</p>}
      {[...col.secoes.map((s) => ({ s, padrao: true })), ...(col.recolhidas ?? []).map((s) => ({ s, padrao: false }))].map(({ s, padrao }) => {
        const k = `${col.ag}:${s.nome}`;
        const aberta = abertas[k] ?? padrao;
        return (
          <div className="secao" key={k}>
            <button className="recolhida" aria-expanded={aberta} onClick={() => setAbertas((a) => ({ ...a, [k]: !aberta }))}>
              <span className={`gira${aberta ? " aberta" : ""}`}>{Icone.seta}</span>{s.nome} <span>{s.cards.length}</span>
            </button>
            {aberta && (s.cards.length ? <ul className="lista">{s.cards.slice(0, 60).map(cartao)}</ul>
              : <p className="vazio">{/altera/i.test(s.nome) ? "Nenhuma alteração pedida." : col.ag === "fabio" && /demanda/i.test(s.nome) ? "Nada novo do Fábio. Quando ele criar um card, aparece aqui." : "Nada aqui agora."}</p>)}
          </div>
        );
      })}
    </section>
  );

  const ultimo = pedidos[pedidos.length - 1];
  const estUltimo = ultimo ? estadoDoPedido(ultimo, mac) : null;

  const painelPedido = (
    <div className="pedido">
      <div className="pedido-cabeca">
        {celular && <button className="icone-botao" onClick={() => setFolha(false)} aria-label="Voltar para a lista">{Icone.voltar}</button>}
        <h2>Pedido para o Jota</h2>
        <span className="sutil">{selecao.length === 1 ? "1 vídeo" : `${selecao.length} vídeos`}</span>
      </div>
      {!selecao.length && <p className="sutil">Toque nos cards na ordem em que quer editar. O primeiro toque vira o 1.</p>}
      <ol className="escolhidos">
        {selecao.map((c, i) => (
          <li key={c.id}>
            <span className="num">{i + 1}</span>
            <span className="ponto" style={{ background: AGENCIAS[c.ag]?.cor }} aria-hidden="true" />
            <span className="nome">{c.cli}{c.tit ? <span className="sutil"> · {c.tit}</span> : null}</span>
            <button className="icone-botao" onClick={() => tocar(c)} aria-label={`Tirar ${c.cli} do pedido`} disabled={!!envio}>{Icone.x}</button>
          </li>
        ))}
      </ol>
      <label htmlFor="fala" className="rotulo">O que você falou</label>
      <div className="fala-caixa">
        <textarea id="fala" value={fala} onChange={(e) => setFala(e.target.value)} disabled={!!envio}
          placeholder="Aperte o microfone e explique os vídeos: o que tem em cada um, o que é urgente, o estilo…" />
        <button className={`mic${ditado.ouvindo ? " ouvindo" : ""}`} onClick={() => (ditado.ouvindo ? ditado.parar() : ditado.comecar(fala))}
          aria-label={ditado.ouvindo ? "Parar de ouvir" : "Falar o pedido"} disabled={!!envio}>{Icone.mic}</button>
        <span className={`mic-texto${ditado.ouvindo ? " ouvindo" : ""}`}>{ditado.ouvindo ? "Ouvindo… pode falar" : "Toque no microfone e fale"}</span>
      </div>
      {ditado.erro && <p className="aviso-erro">{ditado.erro}</p>}
      {envio ? (
        <div className="contagem" role="status">
          <span>Mandando em {envio.restam} s</span>
          <button className="botao leve" onClick={desfazer}>Desfazer</button>
          <button className="botao leve" onClick={() => enviar(envio.pedido)}>Já</button>
        </div>
      ) : (
        <button className="botao principal grande" onClick={mandar}>{Icone.enviar}Mandar ao Jota</button>
      )}
      <p className="sutil pequeno">Chega na conversa do Jota com os links dos cards, nesta ordem. {acordado ? "" : "O Mac parece dormindo: o pedido espera e chega quando ele acordar."}</p>
      <div className="rodape-pedido">
        <span className={`ponto ${acordado ? "verde" : "cinza"}`} aria-hidden="true" />
        <span>{acordado ? "Mac acordado" : mac?.visto ? `Mac sem sinal desde ${horaCurta(mac.visto)}` : "Mac ainda não deu sinal"}
          {ultimo && <> · último pedido {horaCurta(ultimo.criado)}: {estUltimo.texto}{estUltimo.quando ? ` ${horaCurta(estUltimo.quando)}` : ""}</>}</span>
      </div>
    </div>
  );

  const avisoEl = (
    <>
      {pendente && !envio && (
        <div className="faixa erro" role="alert">
          <span>Um pedido de {horaCurta(pendente.criado)} ainda não saiu.</span>
          <button className="botao leve" onClick={() => enviar(pendente)}>Tentar de novo</button>
        </div>
      )}
      {aviso && !(aviso.acao && pendente) && (
        <div className={`faixa ${aviso.tom}`} role="status"><span>{aviso.texto}</span>
          <button className="icone-botao" onClick={() => setAviso(null)} aria-label="Fechar aviso">{Icone.x}</button></div>
      )}
    </>
  );

  const cabeca = (
    <header className="topo">
      <div className="topo-titulo">
        <h1>Demandas</h1>
        <span className="sutil">{new Date().toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" })}
          {quadros?.atualizado ? ` · atualizado às ${horaCurta(quadros.atualizado)}` : ""}</span>
      </div>
      <button className="botao leve" onClick={() => atualizarQuadros()} disabled={lendo} aria-label="Atualizar os quadros">
        <span className={lendo ? "girando" : ""}>{Icone.atualizar}</span>{celular ? "" : lendo ? "Lendo…" : "Atualizar"}</button>
    </header>
  );

  if (!quadros && lendo) return <div className="app">{cabeca}<p className="sutil carregando">Lendo os três quadros…</p></div>;
  if (!quadros) return (
    <div className="app">{cabeca}
      <div className="carregando"><p className="aviso-erro">{erroQuadros || "Não consegui ler os quadros."}</p>
        <button className="botao principal" onClick={() => atualizarQuadros()}>Tentar de novo</button></div>
    </div>
  );

  if (!celular) {
    return (
      <div className="app">
        {cabeca}
        {erroQuadros && <div className="faixa neutro"><span>{erroQuadros}</span></div>}
        {avisoEl}
        <div className="mesa">
          <main className="colunas">{colunas.map((c) => coluna(c))}</main>
          <aside className="lado">{painelPedido}</aside>
        </div>
      </div>
    );
  }

  const visiveis = aba === "tudo" ? colunas : colunas.filter((c) => c.ag === aba);
  return (
    <div className="app celular">
      {cabeca}
      <nav className="abas" aria-label="Agências">
        {[{ ag: "tudo", nome: "Tudo", n: colunas.reduce((s, c) => s + contagem(c), 0) }, ...colunas.map((c) => ({ ag: c.ag, nome: c.nome, n: contagem(c) }))].map((a) => (
          <button key={a.ag} className={aba === a.ag ? "ativa" : ""} onClick={() => setAba(a.ag)} aria-pressed={aba === a.ag}>{a.nome} <span>{a.n}</span></button>
        ))}
      </nav>
      {erroQuadros && <div className="faixa neutro"><span>{erroQuadros}</span></div>}
      {avisoEl}
      <main className="colunas-celular">{visiveis.map((c) => coluna(c, aba === "tudo"))}</main>
      <div className="bandeja">
        <div className="bandeja-linha">
          <span>{selecao.length ? `${selecao.length} ${selecao.length === 1 ? "vídeo" : "vídeos"} na ordem` : "Toque nos vídeos na ordem"}</span>
          <span className="bolinhas" aria-hidden="true">{selecao.slice(0, 8).map((c, i) => <span key={c.id}>{i + 1}</span>)}</span>
        </div>
        <button className="botao principal grande" onClick={() => setFolha(true)}>{Icone.mic}{envio ? `Mandando em ${envio.restam} s` : "Falar o pedido"}</button>
      </div>
      {folha && (
        <div className="folha-fundo" onClick={(e) => e.target === e.currentTarget && setFolha(false)}>
          <div className="folha" role="dialog" aria-modal="true" aria-label="Pedido para o Jota">
            <span className="alca" aria-hidden="true" />
            {painelPedido}
          </div>
        </div>
      )}
    </div>
  );
}
