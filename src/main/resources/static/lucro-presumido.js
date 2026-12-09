/*
 * IRPJ e CSLL no Lucro Presumido, com o acréscimo de 10% nos percentuais de
 * presunção da LC 224/2025 (art. 4º, § 4º, VII), regulamentado pelo
 * Decreto 12.808/2025 e pela IN RFB 2.305/2025 (arts. 14 e 15, redação da IN RFB 2.306/2026).
 *
 * Regras aplicadas:
 *  - acréscimo de 10% no percentual (ex.: 8% -> 8,8%; 32% -> 35,2%) só sobre a
 *    receita bruta que excede R$ 5 milhões no ano (art. 15, caput);
 *  - limite de R$ 1.250.000 por trimestre, verificado pela receita do trimestre,
 *    e a parte não usada passa para os trimestres seguintes do ano (§§ 2º a 4º);
 *  - no último trimestre confere-se o limite anual e recalcula-se o ano; a
 *    diferença dos trimestres anteriores é ajustada no último (§ 5º);
 *  - com mais de uma atividade, o excesso é repartido pela participação de cada
 *    atividade na receita do trimestre (§ 6º);
 *  - início/encerramento de atividade: limite anual = trimestres em atividade x
 *    R$ 1.250.000 (§ 9º);
 *  - receitas que não passam por presunção (financeiras, ganhos de capital,
 *    demais receitas) não contam para o limite e entram integralmente na base;
 *  - vigência: IRPJ desde 1º/01/2026; CSLL desde 1º/04/2026 (noventena), por
 *    isso em 2026 a CSLL só tem o acréscimo do 2º ao 4º trimestre, com limite
 *    de R$ 3.750.000.
 *
 * Alíquotas: IRPJ 15% + adicional de 10% sobre a base que passar de
 * R$ 60.000 no trimestre (R$ 20.000 por mês em atividade); CSLL 9%.
 */
(function (root) {
  'use strict';

  const LIMITE_TRIMESTRAL = 1250000;
  const ACRESCIMO = 0.10;

  /* Percentuais de presunção (Lei 9.249/1995, arts. 15 e 20). */
  const ATIVIDADES = {
    combustiveis: { nome: 'Revenda de combustíveis (álcool, gás natural, derivados de petróleo)', irpj: 1.6, csll: 12 },
    comercio:     { nome: 'Comércio, indústria, transporte de carga, serviços hospitalares, construção com material', irpj: 8, csll: 12 },
    passageiros:  { nome: 'Transporte de passageiros (exceto carga)', irpj: 16, csll: 12 },
    servicos:     { nome: 'Serviços em geral, intermediação, administração, locação, profissões regulamentadas', irpj: 32, csll: 32 }
  };

  const r2 = v => Math.round((Number(v) || 0) * 100) / 100;
  const soma = a => a.reduce((s, v) => s + v, 0);

  /*
   * Excesso da receita sobre o limite em cada trimestre (já com o ajuste anual).
   * receitas: receita bruta sujeita à presunção em cada trimestre (4 posições);
   * ativos: trimestres em que o limite vale (atividade + vigência do tributo).
   * Devolve { provisorio:[4], final:[4], limiteAnual }.
   */
  function excessos(receitas, ativos) {
    const idx = [0, 1, 2, 3].filter(t => ativos[t]);
    const provisorio = [0, 0, 0, 0];
    const final = [0, 0, 0, 0];
    const limiteAnual = idx.length * LIMITE_TRIMESTRAL;
    if (!idx.length) return { provisorio, final, limiteAnual };

    let sobra = 0;
    idx.forEach(t => {
      const limite = LIMITE_TRIMESTRAL + sobra;
      provisorio[t] = Math.max(0, receitas[t] - limite);
      sobra = Math.max(0, limite - receitas[t]);
    });

    const ultimo = idx[idx.length - 1];
    const anteriores = idx.slice(0, -1);
    const receitaAno = soma(idx.map(t => receitas[t]));
    const excessoAno = Math.max(0, receitaAno - limiteAnual);
    const excessoAnteriores = soma(anteriores.map(t => provisorio[t]));

    if (excessoAnteriores <= excessoAno) {
      anteriores.forEach(t => { final[t] = provisorio[t]; });
      final[ultimo] = excessoAno - excessoAnteriores;
    } else {
      /* O ano fechou com excesso menor que o já tributado nos trimestres
         anteriores: recalcula-os proporcionalmente e nada sobra para o último. */
      const f = excessoAnteriores ? excessoAno / excessoAnteriores : 0;
      anteriores.forEach(t => { final[t] = provisorio[t] * f; });
      final[ultimo] = 0;
    }
    return { provisorio, final, limiteAnual };
  }

  /*
   * entrada = {
   *   ano: 2026 | 2027 | ...,
   *   trimestresAtivos: [bool x4]   (padrão: todos),
   *   atividades: [{ tipo: 'comercio'|..., receitas: [n x4], pIrpj?, pCsll? }],
   *   outrasReceitas: [n x4]        (financeiras, ganhos de capital etc.),
   *   mesesAtivos: [n x4]           (padrão: 3; usado no limite do adicional do IRPJ)
   * }
   */
  function calcular(entrada) {
    const ano = Number(entrada.ano) || 2027;
    const ativos = (entrada.trimestresAtivos || [true, true, true, true]).map(Boolean);
    const meses = (entrada.mesesAtivos || [3, 3, 3, 3]).map((m, t) => ativos[t] ? (Number(m) || 3) : 0);
    const outras = [0, 1, 2, 3].map(t => ativos[t] ? Number((entrada.outrasReceitas || [])[t]) || 0 : 0);
    const atividades = (entrada.atividades || []).map(a => {
      const base = ATIVIDADES[a.tipo] || {};
      return {
        tipo: a.tipo,
        nome: a.nome || base.nome || a.tipo,
        pIrpj: a.pIrpj != null ? Number(a.pIrpj) : base.irpj,
        pCsll: a.pCsll != null ? Number(a.pCsll) : base.csll,
        receitas: [0, 1, 2, 3].map(t => ativos[t] ? Number((a.receitas || [])[t]) || 0 : 0)
      };
    });
    const receitaTri = [0, 1, 2, 3].map(t => soma(atividades.map(a => a.receitas[t])));

    const vigIrpj = [0, 1, 2, 3].map(t => ativos[t] && ano >= 2026);
    const vigCsll = [0, 1, 2, 3].map(t => ativos[t] && (ano > 2026 || (ano === 2026 && t >= 1)));
    const exIrpj = excessos(receitaTri, vigIrpj);
    const exCsll = excessos(receitaTri, vigCsll);

    /* Base presumida de um trimestre, dado o excesso daquele trimestre. */
    function basePresumida(t, excesso, campo) {
      let normal = 0, acrescimo = 0;
      atividades.forEach(a => {
        const p = a[campo] / 100;
        const parte = receitaTri[t] ? excesso * a.receitas[t] / receitaTri[t] : 0;
        normal += a.receitas[t] * p;
        acrescimo += parte * p * ACRESCIMO;
      });
      return { normal, acrescimo, total: normal + acrescimo + outras[t] };
    }
    const irpjDe = (base, t) => {
      const limiteAdicional = 20000 * meses[t];
      return base * 0.15 + Math.max(0, base - limiteAdicional) * 0.10;
    };
    const csllDe = base => base * 0.09;

    const trimestres = [0, 1, 2, 3].map(t => {
      const bI = basePresumida(t, exIrpj.final[t], 'pIrpj');
      const bC = basePresumida(t, exCsll.final[t], 'pCsll');
      const bIp = basePresumida(t, exIrpj.provisorio[t], 'pIrpj');
      const bCp = basePresumida(t, exCsll.provisorio[t], 'pCsll');
      const bI0 = basePresumida(t, 0, 'pIrpj');
      const bC0 = basePresumida(t, 0, 'pCsll');
      return {
        trimestre: t + 1,
        ativo: ativos[t],
        receitaBruta: r2(receitaTri[t]),
        outrasReceitas: r2(outras[t]),
        excessoIrpj: r2(exIrpj.final[t]),
        excessoCsll: r2(exCsll.final[t]),
        baseIrpj: r2(bI.total),
        acrescimoBaseIrpj: r2(bI.acrescimo),
        baseCsll: r2(bC.total),
        acrescimoBaseCsll: r2(bC.acrescimo),
        irpj: r2(irpjDe(bI.total, t)),
        csll: r2(csllDe(bC.total)),
        irpjProvisorio: r2(irpjDe(bIp.total, t)),
        csllProvisorio: r2(csllDe(bCp.total)),
        irpjSemLC224: r2(irpjDe(bI0.total, t)),
        csllSemLC224: r2(csllDe(bC0.total))
      };
    });

    /* Ajuste do § 5º: o último trimestre paga o devido no ano menos o que já foi
       pago (provisório) nos anteriores. Pode resultar em valor a compensar. */
    const ultimoAtivo = [3, 2, 1, 0].find(t => ativos[t]);
    let ajusteIrpj = 0, ajusteCsll = 0;
    trimestres.forEach((q, t) => {
      if (t === ultimoAtivo || !q.ativo) return;
      ajusteIrpj += q.irpj - q.irpjProvisorio;
      ajusteCsll += q.csll - q.csllProvisorio;
    });
    trimestres.forEach((q, t) => {
      if (!q.ativo) { q.irpjAPagar = 0; q.csllAPagar = 0; return; }
      if (t === ultimoAtivo) {
        q.irpjAPagar = r2(q.irpj + ajusteIrpj);
        q.csllAPagar = r2(q.csll + ajusteCsll);
      } else {
        q.irpjAPagar = q.irpjProvisorio;
        q.csllAPagar = q.csllProvisorio;
      }
    });

    const tot = k => r2(soma(trimestres.map(q => q[k] || 0)));
    return {
      ano,
      limiteAnualIrpj: exIrpj.limiteAnual,
      limiteAnualCsll: exCsll.limiteAnual,
      trimestres,
      ajusteUltimoTrimestre: { irpj: r2(ajusteIrpj), csll: r2(ajusteCsll) },
      totais: {
        receitaBruta: tot('receitaBruta'),
        irpj: tot('irpj'), csll: tot('csll'),
        irpjSemLC224: tot('irpjSemLC224'), csllSemLC224: tot('csllSemLC224'),
        aumento: r2(tot('irpj') + tot('csll') - tot('irpjSemLC224') - tot('csllSemLC224'))
      }
    };
  }

  const api = { calcular, ATIVIDADES, LIMITE_TRIMESTRAL };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.LucroPresumido = api;
})(typeof window !== 'undefined' ? window : this);
