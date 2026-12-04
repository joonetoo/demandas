// Nuvem de MENTIRA, só para o servidor de teste (npm run falsa). Não fala com o Supabase, o ClickUp nem o Trello:
// quadros inventados a partir dos de 04/12/2026 e uma "app_data" guardada só neste navegador.
// Também finge o Mac: 3 s depois de um pedido chegar, ele vai para a caixinha; 6 s depois, entregue ao Jota.
export const SUPABASE_URL = "falsa";
export const EMAIL_DO_DONO = "joel.netomga@gmail.com";
export const FALSA = true;

const CHAVE = "falsa-app_data";
const banco = () => { try { return JSON.parse(localStorage.getItem(CHAVE)) || {}; } catch { return {}; } };
const salvar = (b) => localStorage.setItem(CHAVE, JSON.stringify(b));
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
// window.__falhar = true no console faz a nuvem falhar (para testar o "não consegui mandar")
const falhou = () => (window.__falhar ? { message: "Failed to fetch (falsa)" } : null);

function macInicial() {
  return {
    visto: new Date().toISOString(),
    entregues: {},
    jota: { "clickup:17ttn4mzk7n": "rev", "clickup:17ttn4mz90z": "rev", "clickup:17ttn4mz8ra": "rev", "clickup:17ttn4mz8re": "edit", "clickup:17ttn4mz8rk": "fila", "clickup:17ttn4mz8d8": "fila" },
  };
}
function garantirMac() {
  const b = banco();
  if (!b["demandas-mac-v1"]) { b["demandas-mac-v1"] = { data: macInicial(), updated_at: new Date().toISOString() }; salvar(b); }
  const m = b["demandas-mac-v1"];
  m.data.visto = new Date().toISOString();
  salvar(b);
}
function fingirMac(pedidoId) {
  setTimeout(() => { const b = banco(); const m = b["demandas-mac-v1"]; if (!m) return; m.data.entregues[pedidoId] = { caixa: new Date().toISOString(), jota: null }; salvar(b); }, 3000);
  setTimeout(() => { const b = banco(); const m = b["demandas-mac-v1"]; if (!m) return; m.data.entregues[pedidoId].jota = new Date().toISOString(); salvar(b); }, 6000);
}

function consulta() {
  const q = { filtros: [], acao: "select", valores: null, retorno: false };
  const api = {
    select() { q.retorno = true; return api; },
    eq(c, v) { q.filtros.push([c, v]); return api; },
    update(v) { q.acao = "update"; q.valores = v; return api; },
    insert(v) { q.acao = "insert"; q.valores = v; return executar(); },
    maybeSingle() { return executar(true); },
    then(ok, erro) { return executar().then(ok, erro); },
  };
  async function executar(single) {
    await espera(150);
    const f = falhou(); if (f) return { data: null, error: f };
    garantirMac();
    const b = banco();
    const id = (q.filtros.find(([c]) => c === "id") || [])[1];
    if (q.acao === "insert") {
      if (b[q.valores.id]) return { data: null, error: { code: "23505", message: "duplicate key" } };
      b[q.valores.id] = { data: q.valores.data, updated_at: q.valores.updated_at }; salvar(b);
      (q.valores.data.pedidos || []).forEach((p) => fingirMac(p.id));
      return { data: null, error: null };
    }
    if (q.acao === "update") {
      const l = b[id];
      const carimbo = (q.filtros.find(([c]) => c === "updated_at") || [])[1];
      if (!l || (carimbo && l.updated_at !== carimbo)) return { data: [], error: null };
      const antes = new Set((l.data.pedidos || []).map((p) => p.id));
      b[id] = { data: q.valores.data, updated_at: q.valores.updated_at }; salvar(b);
      (q.valores.data.pedidos || []).filter((p) => !antes.has(p.id)).forEach((p) => fingirMac(p.id));
      return { data: [{ updated_at: q.valores.updated_at }], error: null };
    }
    const l = b[id];
    return { data: l ? { data: l.data, updated_at: l.updated_at } : null, error: null };
  }
  return api;
}

const w = (id, cli, tit, prazo, pai) => ({ id: `clickup:${id}`, ag: "wide", cli, tit, url: `https://app.clickup.com/t/${id}`, prazo, ...(pai ? { pai: `clickup:${pai}` } : {}) });
const t = (ag, id, cli, prazo, feito) => ({ id: `trello:${id}`, ag, cli, tit: "", url: `https://trello.com/c/${id}`, prazo, ...(feito ? { feito: true } : {}) });
const QUADROS = () => ({
  atualizado: new Date().toISOString(),
  colunas: [
    { ag: "wide", nome: "WIDE", fonte: "ClickUp", url: "https://app.clickup.com/", secoes: [
      { nome: "A fazer", cards: [] },
      { nome: "Em andamento", cards: [
        { ...w("17ttn4mzt00", "Dr. Matheus Jafar · dez S01", "", null), desc: "Vídeo captado dia 28/11.\nCortar a parte do começo, usar a trilha da semana passada." },
        w("17ttn4mz8qt", "OM Medical Spa · dez S03", "O primeiro compromisso das férias pode ser em silêncio.", "2026-12-10", "17ttn4mz8qr"),
        w("17ttn4mzk74", "Dra. Letícia Dracxler · dez S04", "Por que duas pacientes com o mesmo procedimento têm resultados tão diferentes?", "2026-12-17", "17ttn4mzk73"),
        w("17ttn4mzk78", "Dra. Letícia Dracxler · dez S05", "Envelhecer todo mundo envelhece. A diferença está no como.", "2026-12-17", "17ttn4mzk77"),
        w("17ttn4mz90x", "Dra. Shadia Jamal · dez S04", "Que neste Natal sobre tempo pra ficar mais um pouco com quem você ama. Feliz Natal!", "2026-12-17", "17ttn4mz90w"),
        w("17ttn4mz910", "Dra. Shadia Jamal · dez S05", "“É só uma taça.” Mas quantas taças isso vira no mês?", "2026-12-17", "17ttn4mz90z"),
        w("17ttn4mzk7h", "Dra. Letícia Dracxler · jan S01", "Medicina regenerativa. Você já ouviu falar?", "2026-12-17", "17ttn4mzk7g"),
        { ...w("17ttn4mzk7p", "Dra. Letícia Dracxler · jan S02", "Tive meu bebê. Quando posso voltar a fazer os procedimentos?", "2027-01-07", "17ttn4mzk7n"), desc: "- Vídeo já captado, está com a equipe para edição.\nInfos do vídeo: 10.MP4 | Sentada com blazer branco.\n\nTranscrição do vídeo: Essa é uma das perguntas que eu mais recebo de pacientes no pós-parto. E a resposta honesta é: depende do momento de cada uma." },
        w("17ttn4mz8rb", "OM Medical Spa · jan S02", "(REELS) Você sabe receber cuidado sem tentar retribuir?", "2027-01-07", "17ttn4mz8ra"),
        w("17ttn4mz8rf", "OM Medical Spa · jan S03", "Isso aqui é o avesso de um dia cheio de notificações.", "2027-01-14", "17ttn4mz8re"),
        w("17ttn4mz8d9", "Clínica Dall'Antonia · jan S03", "O preventivo mudou? Entenda o teste de DNA-HPV", "2027-01-14", "17ttn4mz8d8"),
        w("17ttn4mz8rm", "OM Medical Spa · jan S04", "Que parte desse ritual você dividiria com alguém?", "2027-01-21", "17ttn4mz8rk"),
        w("17ttn4mz8f2", "Clínica Dall'Antonia · jan S04", "Janeiro Roxo: uma mancha que não coça nem dói também precisa de avaliação.", "2027-01-21", "17ttn4mz8f1"),
      ] },
      { nome: "Alteração", cards: [] },
    ], recolhidas: [] },
    { ag: "fabio", nome: "Fábio", fonte: "Trello · Videos - Joel", url: "https://trello.com/b/PACa07QU", secoes: [
      { nome: "Demandas", cards: [{ ...t("fabio", "novo1xxx", "Juliana Prado 2", "2026-12-06"), desc: "Corte seco, legenda amarela.\nMúsica: a mesma do vídeo 1." }] }, { nome: "Alteração", cards: [] },
    ], recolhidas: [{ nome: "Edição", cards: [] }, { nome: "Editado", cards: [t("fabio", "m2HACQwQ", "Aline Azambuja 1", "2026-12-03")] },
      { nome: "Finalizados Dezembro", cards: [t("fabio", "FrwS3zFG", "Isabella Campos 1", "2026-12-01"), t("fabio", "sWb0W9Av", "Marcela Carvalho 1", "2026-12-02")] }] },
    { ag: "wad", nome: "WAD", fonte: "Trello · WAD Audiovisual 2026", url: "https://trello.com/b/B3cAWe3W", secoes: [
      { nome: "EDIÇÃO JOEL", cards: [
        t("wad", "cortesOK", "CORTES - ODONTOKERR/ BLACK BELT", "2026-12-08"),
        t("wad", "orto01xx", "01 VIDEO - ORTODICAS", "2027-01-09"),
        t("wad", "vaz6xxxx", "DRA ISABELLA VAZ - 6 VIDEOS", null),
        t("wad", "jcunha6x", "DR JOAO CUNHA 6 VIDEOS JOEL", "2026-12-01", true),
        t("wad", "zoratto1", "DR RAFAEL ZORATTO CIRURGIAS", null, true),
      ] },
    ], recolhidas: [{ nome: "APROVACAO DO VIDEO", cards: [t("wad", "ferlin01", "Video Ferlin", "2026-12-07", true)] }] },
  ],
});

let entrou = localStorage.getItem("falsa-entrou") === "1";
const ouvintes = new Set();
const sessao = () => (entrou ? { user: { email: EMAIL_DO_DONO }, access_token: "falsa" } : null);

export const supabase = {
  auth: {
    async getSession() { return { data: { session: sessao() } }; },
    onAuthStateChange(f) { ouvintes.add(f); return { data: { subscription: { unsubscribe: () => ouvintes.delete(f) } } }; },
    async signInWithOtp() { await espera(300); return { error: null }; },
    async verifyOtp({ token }) {
      await espera(300);
      if (token !== "123456") return { error: { message: "Token has expired or is invalid" } };
      entrou = true; localStorage.setItem("falsa-entrou", "1");
      ouvintes.forEach((f) => f("SIGNED_IN", sessao()));
      return { error: null };
    },
  },
  from() { return consulta(); },
  functions: {
    async invoke() {
      await espera(500);
      const f = falhou(); if (f) return { data: null, error: f };
      return { data: QUADROS(), error: null };
    },
  },
};
