import { describe, it, expect } from "vitest";
import { alternar, prazoInfo, textoPedido, jotaDoCard, estadoDoPedido, macAcordado } from "../src/logica.js";

const a = { id: "clickup:1", ag: "wide", cli: "OM · dez S03", tit: "Silêncio", url: "https://app.clickup.com/t/1", prazo: "2026-12-10", pai: "clickup:0" };
const b = { id: "trello:x", ag: "wad", cli: "Cortes Odontokerr", tit: "", url: "https://trello.com/c/x", prazo: null };

describe("seleção", () => {
  it("guarda a ordem dos cliques e tira no segundo clique", () => {
    let s = alternar([], b); s = alternar(s, a);
    expect(s.map((c) => c.id)).toEqual(["trello:x", "clickup:1"]);
    expect(alternar(s, b).map((c) => c.id)).toEqual(["clickup:1"]);
  });
});
describe("prazo", () => {
  it("aperta perto do dia", () => {
    expect(prazoInfo("2026-12-10", "2026-12-04")).toEqual({ texto: "até 10/12", urgente: false });
    expect(prazoInfo("2026-12-06", "2026-12-04").urgente).toBe(true);
    expect(prazoInfo("2026-12-04", "2026-12-04").texto).toBe("vence hoje");
    expect(prazoInfo("2026-12-01", "2026-12-04").texto).toBe("atrasado · 01/12");
    expect(prazoInfo(null).texto).toBe("sem prazo");
  });
});
describe("recado ao Jota", () => {
  it("leva a ordem, os links e a fala sem mudar", () => {
    const t = textoPedido({ cards: [b, a], fala: "  começa pela Odontokerr ", quando: new Date(2026, 11, 4, 9, 5), aparelho: "celular" });
    expect(t).toContain("2 vídeos para editar, nesta ordem (pedido de 04/12 às 9h05, pelo celular)");
    expect(t).toContain("1. WAD · Cortes Odontokerr https://trello.com/c/x");
    expect(t).toContain('2. WIDE · OM · dez S03: "Silêncio" (prazo 10/12) https://app.clickup.com/t/1');
    expect(t).toContain("O que o Joel falou, sem mudar uma palavra:\ncomeça pela Odontokerr");
  });
  it("sem fala avisa", () => {
    expect(textoPedido({ cards: [a], fala: "" })).toContain("não falou nada além da ordem");
  });
});
describe("estado do Jota e do Mac", () => {
  it("acha pelo card ou pelo card pai", () => {
    expect(jotaDoCard(a, { "clickup:0": "edit" })).toBe("edit");
    expect(jotaDoCard(a, { "clickup:1": "rev", "clickup:0": "edit" })).toBe("rev");
    expect(jotaDoCard(b, {})).toBe(null);
  });
  it("pedido e sinal do Mac", () => {
    expect(estadoDoPedido({ id: "p1" }, null).texto).toBe("esperando o Mac pegar");
    expect(estadoDoPedido({ id: "p1" }, { entregues: { p1: { caixa: "x", jota: null } } }).texto).toBe("na caixinha do Jota");
    expect(estadoDoPedido({ id: "p1" }, { entregues: { p1: { caixa: "x", jota: "y" } } }).texto).toBe("entregue ao Jota");
    expect(macAcordado({ visto: new Date(1000).toISOString() }, 1000 + 60000)).toBe(true);
    expect(macAcordado({ visto: new Date(1000).toISOString() }, 1000 + 10 * 60000)).toBe(false);
  });
});
