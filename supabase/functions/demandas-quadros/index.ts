// Porteiro da tela Demandas (Joel, 04/12/2026). Só LÊ o ClickUp (WIDE) e os dois Trellos (Fábio e WAD) e devolve
// tudo arrumado para a tela. As chaves ficam nos "secrets" do Supabase (o Joel coloca no painel), nunca na página:
//   CLICKUP_TOKEN  (token pessoal do ClickUp, conta do Joel)
//   TRELLO_KEY + TRELLO_TOKEN  (da conta joelnetofilmes1, a que enxerga os quadros do Fábio e da WAD)
// Só o Joel entra: confere o e-mail de quem chamou antes de buscar qualquer coisa.
// Nunca move, comenta nem marca nada: só GET.

const DONO = "joel.netomga@gmail.com";
const CLICKUP_LISTA = "211079124"; // WIDE · Edição
const FABIO = "PACa07QU"; // Trello "Videos - Joel"
const WAD = "B3cAWe3W"; // Trello "WAD AUDIOVISUAL 2026"

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};
const resp = (status: number, corpo: unknown) =>
  new Response(JSON.stringify(corpo), { status, headers: { ...CORS, "Content-Type": "application/json" } });

type Card = { id: string; ag: string; cli: string; tit: string; url: string; prazo: string | null; feito?: boolean; pai?: string };
type Secao = { nome: string; cards: Card[] };
type Coluna = { ag: string; nome: string; fonte: string; url: string; secoes: Secao[]; recolhidas: Secao[]; erro?: string };

const MES_NOME: Record<string, string> = { janeiro: "jan", fevereiro: "fev", "março": "mar", marco: "mar", abril: "abr", maio: "mai", junho: "jun", julho: "jul", agosto: "ago", setembro: "set", outubro: "out", novembro: "nov", dezembro: "dez" };

// "[OM Medical Spa] Janeiro - Semana 3" → "OM Medical Spa · jan S03"
export function nomeWide(nome: string): string {
  const m = /^\s*\[([^\]]+)\]\s*(.*)$/.exec(nome);
  if (!m) return nome.trim();
  const resto = m[2].trim();
  const s = /^([A-Za-zçÇ]+)\s*-\s*Semana\.?\s*(\d+)/i.exec(resto);
  if (s) {
    const mes = MES_NOME[s[1].toLowerCase()] ?? s[1].toLowerCase().slice(0, 3);
    return `${m[1].trim()} · ${mes} S${s[2].padStart(2, "0")}`;
  }
  return resto ? `${m[1].trim()} · ${resto}` : m[1].trim();
}
const tituloVideo = (nome: string) => nome.replace(/^\s*VIDEO\s*\d*\s*:\s*/i, "").trim();

// data local de São Paulo (AAAA-MM-DD) de um instante
function diaSP(ms: number): string {
  const p = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(ms));
  return p;
}
// ClickUp grava o prazo "sem hora" como meia-noite UTC do dia; usa o dia UTC nesse caso
function prazoClickup(v: unknown): string | null {
  if (!v) return null;
  const ms = Number(v);
  if (!Number.isFinite(ms)) return null;
  const d = new Date(ms);
  if (d.getUTCHours() === 0 && d.getUTCMinutes() === 0) return d.toISOString().slice(0, 10);
  return diaSP(ms);
}

async function getJson(url: string, init?: RequestInit) {
  const r = await fetch(url, { ...init, signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error(`${r.status} ${(await r.text()).slice(0, 120)}`);
  return r.json();
}

async function wide(): Promise<Coluna> {
  const col: Coluna = { ag: "wide", nome: "WIDE", fonte: "ClickUp", url: `https://app.clickup.com/`, secoes: [], recolhidas: [] };
  const token = Deno.env.get("CLICKUP_TOKEN");
  if (!token) { col.erro = "Falta a chave do ClickUp."; return col; }
  const h = { headers: { Authorization: token } };
  const [lista, eu] = await Promise.all([
    getJson(`https://api.clickup.com/api/v2/list/${CLICKUP_LISTA}`, h),
    getJson(`https://api.clickup.com/api/v2/user`, h),
  ]);
  const meuId = eu?.user?.id;
  const nomes: string[] = (lista.statuses ?? []).map((s: { status: string }) => s.status);
  const fazer = nomes.filter((s) => /fazer/i.test(s));
  const andamento = nomes.filter((s) => /andamento/i.test(s));
  const altera = nomes.filter((s) => /altera/i.test(s));
  const abertos = [...fazer, ...andamento, ...altera];
  const tarefas: any[] = [];
  for (let page = 0; page < 10; page++) {
    const qs = new URLSearchParams({ subtasks: "true", include_closed: "false", page: String(page) });
    abertos.forEach((s) => qs.append("statuses[]", s));
    const r = await getJson(`https://api.clickup.com/api/v2/list/${CLICKUP_LISTA}/task?${qs}`, h);
    tarefas.push(...(r.tasks ?? []));
    if (r.last_page !== false || !(r.tasks ?? []).length) break;
  }
  const porId = new Map<string, any>(tarefas.map((t) => [t.id, t]));
  // pais que não vieram (estão em aprovação, por exemplo): busca um a um, no máximo 60
  const faltam = [...new Set(tarefas.map((t) => t.parent).filter((p) => p && !porId.has(p)))].slice(0, 60);
  await Promise.all(faltam.map(async (id) => {
    try { porId.set(id, await getJson(`https://api.clickup.com/api/v2/task/${id}`, h)); } catch { /* fica sem o nome do pai */ }
  }));
  const temFilho = new Set(tarefas.map((t) => t.parent).filter(Boolean));
  const card = (t: any): Card => {
    const pai = t.parent ? porId.get(t.parent) : null;
    return {
      id: `clickup:${t.id}`, ag: "wide",
      cli: pai ? nomeWide(pai.name) : nomeWide(t.name),
      tit: pai ? tituloVideo(t.name) : "",
      url: t.url ?? `https://app.clickup.com/t/${t.id}`,
      prazo: prazoClickup(t.due_date) ?? (pai ? prazoClickup(pai.due_date) : null),
      ...(t.parent ? { pai: `clickup:${t.parent}` } : {}),
    };
  };
  const ordenar = (a: Card, b: Card) => (a.prazo ?? "9999").localeCompare(b.prazo ?? "9999") || a.cli.localeCompare(b.cli);
  // vídeo cujo card da semana já foi concluído ou está parado (stand-by, cancelado) some: são sobras antigas
  const paiFechado = (t: any) => {
    const pai = t.parent ? porId.get(t.parent) : null;
    return !!pai && (pai.status?.type === "closed" || pai.status?.type === "done" || !!pai.date_closed
      || /stand.?by|pausad|cancelad/i.test(pai.status?.status ?? ""));
  };
  const videos = tarefas.filter((t) => !temFilho.has(t.id) && !paiFechado(t));
  // só o que está atribuído ao Joel, igual ao que ele vê no ClickUp (pedido de 04/12/2026, vale para as três seções)
  const meus = (st: string[]) => videos
    .filter((t) => st.includes(t.status?.status) && (t.assignees ?? []).some((a: { id: number }) => a.id === meuId))
    .map(card).sort(ordenar);
  col.secoes = [{ nome: "A fazer", cards: meus(fazer) }, { nome: "Alteração", cards: meus(altera) }];
  col.recolhidas = [{ nome: "Em andamento", cards: meus(andamento) }];
  return col;
}

async function trello(ag: "fabio" | "wad"): Promise<Coluna> {
  const board = ag === "fabio" ? FABIO : WAD;
  const col: Coluna = ag === "fabio"
    ? { ag, nome: "Fábio", fonte: "Trello · Videos - Joel", url: `https://trello.com/b/${FABIO}`, secoes: [], recolhidas: [] }
    : { ag, nome: "WAD", fonte: "Trello · WAD Audiovisual 2026", url: `https://trello.com/b/${WAD}`, secoes: [], recolhidas: [] };
  const key = Deno.env.get("TRELLO_KEY"), token = Deno.env.get("TRELLO_TOKEN");
  if (!key || !token) { col.erro = "Falta a chave do Trello."; return col; }
  const qs = new URLSearchParams({ cards: "open", card_fields: "name,due,dueComplete,shortUrl,shortLink", fields: "name", key, token });
  const listas: any[] = await getJson(`https://api.trello.com/1/boards/${board}/lists?${qs}`);
  const card = (c: any): Card => ({
    id: `trello:${c.shortLink}`, ag, cli: c.name.trim(), tit: "", url: c.shortUrl,
    prazo: c.due ? diaSP(Date.parse(c.due)) : null, ...(c.dueComplete ? { feito: true } : {}),
  });
  const secao = (l: any): Secao => {
    const cs = (l.cards ?? []).map(card);
    cs.sort((a: Card, b: Card) => Number(!!a.feito) - Number(!!b.feito) || (a.prazo ?? "9999").localeCompare(b.prazo ?? "9999"));
    return { nome: l.name.trim(), cards: cs };
  };
  const acha = (re: RegExp) => listas.filter((l) => re.test(l.name.trim()));
  if (ag === "fabio") {
    col.secoes = [...acha(/^demanda/i), ...acha(/^altera/i)].map(secao);
    const fin = acha(/^finalizados/i)[0];
    col.recolhidas = [...acha(/^edi[cç][aã]o$/i), ...acha(/^editado/i), ...(fin ? [fin] : [])].map(secao);
  } else {
    col.secoes = [...acha(/edi[cç][aã]o\s+joel/i), ...acha(/altera/i)].map(secao);
    col.recolhidas = acha(/aprova/i).map(secao);
  }
  // uma lista renomeada some daqui sem erro: avisa
  if (!col.secoes.length) col.erro = "Não achei as colunas de sempre neste quadro (alguma foi renomeada?).";
  return col;
}

async function quemChamou(req: Request): Promise<string | null> {
  const auth = req.headers.get("Authorization") ?? "";
  if (!auth.startsWith("Bearer ")) return null;
  const r = await fetch(`${Deno.env.get("SUPABASE_URL")}/auth/v1/user`, {
    headers: { Authorization: auth, apikey: Deno.env.get("SUPABASE_ANON_KEY") ?? "" },
  });
  if (!r.ok) return null;
  const u = await r.json();
  return String(u?.email ?? "").toLowerCase() || null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if ((await quemChamou(req)) !== DONO) return resp(401, { erro: "Só o dono entra." });
  const tentar = async (f: () => Promise<Coluna>, vazio: Coluna): Promise<Coluna> => {
    try { return await f(); } catch (e) { return { ...vazio, erro: `Não consegui ler agora (${String((e as Error)?.message ?? e).slice(0, 80)}).` }; }
  };
  const [w, f, d] = await Promise.all([
    tentar(wide, { ag: "wide", nome: "WIDE", fonte: "ClickUp", url: "https://app.clickup.com/", secoes: [], recolhidas: [] }),
    tentar(() => trello("fabio"), { ag: "fabio", nome: "Fábio", fonte: "Trello · Videos - Joel", url: `https://trello.com/b/${FABIO}`, secoes: [], recolhidas: [] }),
    tentar(() => trello("wad"), { ag: "wad", nome: "WAD", fonte: "Trello · WAD Audiovisual 2026", url: `https://trello.com/b/${WAD}`, secoes: [], recolhidas: [] }),
  ]);
  return resp(200, { atualizado: new Date().toISOString(), colunas: [w, f, d] });
});
