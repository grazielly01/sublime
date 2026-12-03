const prisma = require('../config/database');

const ativosPedido = ['aguardando', 'em_produ__o', 'pronto'];
const ativosOrdem = ['na_fila', 'em_andamento', 'concluida'];
const num = v => Number(v || 0);
const moeda = v => num(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const dia = v => v ? new Date(v).toISOString().slice(0, 10) : null;
const centavos = v => Math.round(num(v) * 100);
const reais = v => v / 100;
const hojeBrasil = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const ordenar = mapa => [...mapa.values()].sort((a, b) => a.data.localeCompare(b.data));

function diario(mapa, data, padrao) {
  if (!mapa.has(data)) mapa.set(data, { data, ...padrao() });
  return mapa.get(data);
}

function financeiro() {
  return { receita: 0, custo: 0, lucro: 0, perdas: 0, valorEmAberto: 0 };
}

function comercial() {
  return { vendasProdutos: [], vendasClientes: [], prazosEntrega: [] };
}

function acumular(lista, chave, valor, campos) {
  let item = lista.find(i => i[chave] === valor);

  if (!item) {
    item = { [chave]: valor, ...campos };
    lista.push(item);
  }
  else for (const campo of Object.keys(campos)) if (typeof campos[campo] === 'number') item[campo] += campos[campo];

  return item;
}

function formatarMetas(metas) {
  return metas.map(meta => ({
    id: String(meta.id_meta),
    nome: meta.titulo_meta || 'Meta',
    atual: Number(meta.qtde_atual_meta ?? meta.valor_atual_meta ?? 0),
    objetivo: Number(meta.qtde_meta ?? meta.valor_alvo_meta ?? 0),
    tipo: meta.tipo_meta === 'moeda' ? 'moeda' : 'numero'
  }));
}

function resumoItens(p) {
  return p.pedido_item.length
    ? p.pedido_item.map(i => `${i.quantidade_item} x ${i.nome_produto_item}`).join('; ')
    : p.nome_produto_pedido || p.descricao_pedido || 'Pedido';
}

function calcularDiasEntrega(inicio, fim) {
  const d1 = dia(inicio);
  const d2 = dia(fim);

  if (!d1 || !d2) return null;

  const diff = (Date.parse(d2) - Date.parse(d1)) / 86400000;

  return Number.isFinite(diff) ? Math.max(0, diff) : null;
}

// Só seleciona as colunas usadas pelo Dashboard. Fotos e comprovantes não viajam nesta consulta.
async function obterDashboard(idFabrica) {
  if (!Number.isSafeInteger(idFabrica) || idFabrica <= 0) {
    throw new Error('Fábrica não identificada.');
  }

  const [pedidos, insumos, produtos, clientes, ordens, entradas, saidas, metas, fornecedores] = await Promise.all([
    prisma.pedido.findMany({
      where: {
        id_fabrica: idFabrica,
        OR: [
          { cliente_pedido: null },
          { cliente: { is: { id_fabrica: idFabrica } } }
        ]
      },
      select: {
        id_pedido: true,
        cliente_pedido: true,
        nome_produto_pedido: true,
        descricao_pedido: true,
        data_solicitacao_pedido: true,
        data_entrega_pedido: true,
        prazo_pedido: true,
        status_pedido: true,
        vlr_total_pedido: true,
        cliente: {
          select: {
            nome_cliente: true
          }
        },
        pedido_item: {
          where: {
            OR: [
              { id_produto: null },
              { produtos: { is: { id_fabrica: idFabrica } } }
            ]
          },
          select: {
            id_produto: true,
            nome_produto_item: true,
            quantidade_item: true,
            preco_unitario_item: true,
            subtotal_item: true,
            custo_unitario_item: true
          }
        }
      }
    }),

    prisma.insumos.findMany({
      where: { id_fabrica: idFabrica },
      select: {
        idInsumo: true,
        nome_insumo: true,
        qtde_em_estoque_insumo: true,
        qtde_minima_insumo: true,
        data_validade_insumo: true,
        lote_insumo: true,
        unidade_medida_insumo: true
      }
    }),

    prisma.produtos.findMany({
      where: { id_fabrica: idFabrica },
      select: {
        id_produto: true,
        nome_produto: true,
        qtde_produto: true,
        categ_produto: true
      }
    }),

    prisma.cliente.findMany({
      where: { id_fabrica: idFabrica },
      select: {
        id_cliente: true,
        nome_cliente: true,
        status_cliente: true
      }
    }),

    prisma.ordens_producao.findMany({
      where: { id_fabrica: idFabrica }
    }),

    prisma.entradas.findMany({
      where: { id_fabrica: idFabrica },
      select: {
        data_entrada: true,
        valor_entrada: true,
        id_pedido_origem: true
      }
    }),

    prisma.saidas.findMany({
      where: { id_fabrica: idFabrica },
      select: {
        data_saida: true,
        valor_saida: true,
        id_pedido_origem: true
      }
    }),

    prisma.meta.findMany({
      where: { id_fabrica: idFabrica },
      orderBy: { id_meta: 'asc' }
    }),

    prisma.fornecedores.findMany({
      where: { id_fabrica: idFabrica },
      orderBy: { data_ultima_movimentacao_fornecedor: 'desc' }
    })
  ]);

  const hoje = hojeBrasil();
  const mes = hoje.slice(0, 7);
  const mapaFinanceiro = new Map(), mapaComercial = new Map(), mapaProducao = new Map();
  const porPedido = new Map(pedidos.map(p => [p.id_pedido, p]));
  const porProduto = new Map(produtos.map(p => [p.id_produto, p]));
  const datasCaixa = new Map();
  const registrados = new Set();
  const baixas = insumos.filter(i => num(i.qtde_em_estoque_insumo) <= num(i.qtde_minima_insumo));

  // O caixa guarda o lucro líquido do pedido, não a venda bruta. Reconstrói a venda
  // e o custo históricos quando há vínculo, sem somar o mesmo lucro uma segunda vez.
  function lancamento(item, entrada) {
    const data = dia(entrada ? item.data_entrada : item.data_saida);
    if (!data) return;

    const f = diario(mapaFinanceiro, data, financeiro);
    const valor = centavos(entrada ? item.valor_entrada : item.valor_saida);
    const id = item.id_pedido_origem;

    if (id != null) {
      if (!datasCaixa.has(id)) datasCaixa.set(id, data);

      const p = porPedido.get(id);

      if (p?.status_pedido === 'entregue' && p.vlr_total_pedido != null && p.pedido_item.length && p.pedido_item.every(i => i.custo_unitario_item != null && i.quantidade_item > 0)) {
        if (registrados.has(id)) return;

        registrados.add(id);

        const venda = centavos(p.vlr_total_pedido);
        const custo = p.pedido_item.reduce((s, i) => s + centavos(i.custo_unitario_item) * i.quantidade_item, 0);

        if (venda - custo === (entrada ? valor : -valor)) {
          f.receita += venda;
          f.custo += custo;
          f.lucro += venda - custo;
          f.perdas += Math.max(0, custo - venda);
          return;
        }
      }
    }

    if (entrada) {
      f.receita += valor;
      f.lucro += valor;
    }
    else {
      f.custo += valor;
      f.lucro -= valor;
      if (id != null) f.perdas += valor;
    }
  }

  entradas.forEach(i => lancamento(i, true));
  saidas.forEach(i => lancamento(i, false));

  // Vendas efetivadas: apenas pedidos entregues.
  const todosPrazosEntrega = [];

  for (const p of pedidos) {
    if (p.status_pedido !== 'entregue') continue;

    const data = datasCaixa.get(p.id_pedido) || dia(p.data_solicitacao_pedido);

    if (!data) continue;

    const c = diario(mapaComercial, data, comercial);

    const diasEntrega = calcularDiasEntrega(
      p.data_solicitacao_pedido,
      p.data_entrega_pedido || p.prazo_pedido || data
    );

    if (diasEntrega !== null) {
      c.prazosEntrega.push(diasEntrega);
      todosPrazosEntrega.push(diasEntrega);
    }

    const nome = p.cliente?.nome_cliente || 'Cliente não informado';

    acumular(c.vendasClientes, 'cliente', nome, {
      pedidos: 1,
      faturamento: reais(centavos(p.vlr_total_pedido))
    });

    for (const i of p.pedido_item) {
      const valor = i.subtotal_item != null
        ? centavos(i.subtotal_item)
        : i.preco_unitario_item != null
          ? centavos(i.preco_unitario_item) * i.quantidade_item
          : 0;

      const produto = porProduto.get(i.id_produto);

      acumular(c.vendasProdutos, 'produto', i.nome_produto_item, {
        quantidade: num(i.quantidade_item),
        faturamento: reais(valor),
        categoria: produto?.categ_produto || null
      });
    }
  }

  // Produção e OEE real por data de conclusão/operação
  const ordensPorData = new Map();

  for (const o of ordens) {
    const data = dia(o.data_conclusao_ordem || o.data_criacao_ordem || o.prazo_ordem);

    if (!data) continue;

    if (!ordensPorData.has(data)) ordensPorData.set(data, []);

    ordensPorData.get(data).push(o);
  }

  for (const [data, lista] of ordensPorData.entries()) {
    const concluidas = lista.filter(o => o.status_ordem === 'concluida' || num(o.quantidade_feita) > 0);
    const totalFeito = concluidas.reduce((s, o) => s + num(o.quantidade_feita), 0);

    if (!totalFeito && concluidas.length === 0) continue;

    const totalPlanejado = concluidas.reduce(
      (s, o) => s + num(o.quantidade_planejada ?? o.qtde_ordem ?? o.quantidade_ordem ?? o.quantidade_feita),
      0
    );

    const totalPerdas = concluidas.reduce(
      (s, o) => s + num(o.quantidade_perda ?? o.perdas_ordem ?? o.refugo ?? 0),
      0
    );

    const disponibilidade = lista.length > 0
      ? Math.round((concluidas.length / lista.length) * 100)
      : 0;

    const desempenho = totalPlanejado > 0
      ? Math.min(100, Math.round((totalFeito / totalPlanejado) * 100))
      : (totalFeito > 0 ? 100 : 0);

    const qualidade = totalFeito > 0
      ? Math.max(0, Math.round(((totalFeito - totalPerdas) / totalFeito) * 100))
      : 0;

    const oee = Math.round((disponibilidade / 100) * (desempenho / 100) * (qualidade / 100) * 100);

    const prod = diario(mapaProducao, data, () => ({
      quantidade: 0,
      oee: 0,
      disponibilidade: 0,
      desempenho: 0,
      qualidade: 0,
      perdasUnidades: 0,
    }));

    prod.quantidade = totalFeito;
    prod.disponibilidade = disponibilidade;
    prod.desempenho = desempenho;
    prod.qualidade = qualidade;
    prod.oee = oee;
    prod.perdasUnidades = totalPerdas;
  }

  const historicoFinanceiro = ordenar(mapaFinanceiro).map(f => ({
    ...f,
    receita: reais(f.receita),
    custo: reais(f.custo),
    lucro: reais(f.lucro),
    perdas: reais(f.perdas)
  }));

  const historicoComercial = ordenar(mapaComercial);
  const historicoProducao = ordenar(mapaProducao);

  const financeiroMes = historicoFinanceiro.filter(f => f.data.startsWith(mes) && f.data <= hoje);

  const soma = (lista, campo) => lista.reduce((s, i) => s + num(i[campo]), 0);

  const entradasMes = entradas.filter(i => dia(i.data_entrada)?.startsWith(mes) && dia(i.data_entrada) <= hoje).reduce((s, i) => s + centavos(i.valor_entrada), 0);

  const saidasMes = saidas.filter(i => dia(i.data_saida)?.startsWith(mes) && dia(i.data_saida) <= hoje).reduce((s, i) => s + centavos(i.valor_saida), 0);

  const pedidosAbertos = pedidos.filter(p => ativosPedido.includes(p.status_pedido));
  const ordensAtivas = ordens.filter(o => ativosOrdem.includes(o.status_ordem));

  const clientesFormatados = clientes.map(c => {
    const lista = pedidos.filter(p => p.cliente_pedido === c.id_cliente && p.status_pedido === 'entregue');
    const faturamento = soma(lista, 'vlr_total_pedido');

    return {
      nome: c.nome_cliente || 'Cliente não informado',
      pedidos: lista.length,
      faturamento,
      ltv: moeda(faturamento),
      status: c.status_cliente || 'ativo'
    };
  }).sort((a, b) => b.faturamento - a.faturamento);

  const entregas = pedidosAbertos
    .filter(p => p.prazo_pedido || p.data_entrega_pedido)
    .sort((a, b) => (a.prazo_pedido || a.data_entrega_pedido) - (b.prazo_pedido || b.data_entrega_pedido))
    .map(p => {
      const data = dia(p.prazo_pedido || p.data_entrega_pedido);

      return {
        cliente: p.cliente?.nome_cliente || 'Cliente não informado',
        produto: resumoItens(p),
        quando: data.split('-').reverse().join('/'),
        urgente: data <= hoje
      };
    });

  const lotes = insumos
    .filter(i => i.data_validade_insumo)
    .sort((a, b) => a.data_validade_insumo - b.data_validade_insumo)
    .map(i => {
      const dias = Math.round((Date.parse(dia(i.data_validade_insumo)) - Date.parse(hoje)) / 86400000);

      return {
        id: i.idInsumo,
        codigo: i.lote_insumo ? '#' + i.lote_insumo.replace(/^#/, '') : '—',
        produto: i.nome_insumo || 'Insumo',
        qtd: `${num(i.qtde_em_estoque_insumo)} ${i.unidade_medida_insumo || 'un'}`,
        vence: dias < 0
          ? `Vencido (${Math.abs(dias)}d)`
          : dias === 0
            ? 'Vence hoje'
            : `${dias} dias`,
        badgeClass: dias <= 7
          ? 'badgeUrgente'
          : dias <= 15
            ? 'badgeAtencao'
            : 'badgeSucesso'
      };
    });

  const mediaCampo = (lista, campo) => lista.length
    ? Math.round(lista.reduce((s, i) => s + num(i[campo]), 0) / lista.length)
    : 0;

  const prazoMedioGeral = todosPrazosEntrega.length
    ? Number((todosPrazosEntrega.reduce((s, d) => s + d, 0) / todosPrazosEntrega.length).toFixed(1))
    : 0;

  return {
    resumo: [
      { titulo: 'Estoque', valor: baixas.length ? 'Atenção' : 'OK', status: baixas.length ? 'atencao' : 'ok' },
      { titulo: 'Produção', valor: ordensAtivas.length ? 'Em andamento' : 'Normal', status: ordensAtivas.length ? 'atencao' : 'ok' },
      { titulo: 'Pedidos', valor: String(pedidosAbertos.length), status: pedidosAbertos.length ? 'urgente' : 'ok' },
      { titulo: 'Financeiro', valor: moeda(reais(entradasMes - saidasMes)), status: 'estavel' }
    ],

    kpis: [
      { titulo: 'Lucro estimado (mês)', valor: moeda(soma(financeiroMes, 'lucro')), variacao: '', status: entradasMes >= saidasMes ? 'positivo' : 'negativo' },
      { titulo: 'Saídas (mês)', valor: moeda(reais(saidasMes)), variacao: '', status: 'negativo' },
      { titulo: 'Faturamento (mês)', valor: moeda(soma(financeiroMes, 'receita')), variacao: '', status: 'positivo' },
      { titulo: 'Pedidos cadastrados', valor: String(pedidos.length), variacao: '', status: 'positivo' }
    ],

    historicoFinanceiro,
    historicoProducao,
    historicoComercial,
    prazoMedioGeral,
    receita: [],
    fluxoSemana: [],
    metas: formatarMetas(metas),

    producao: {
      oee: mediaCampo(historicoProducao, 'oee'),
      disponibilidade: mediaCampo(historicoProducao, 'disponibilidade'),
      desempenho: mediaCampo(historicoProducao, 'desempenho'),
      qualidade: mediaCampo(historicoProducao, 'qualidade'),
    },

    produtos: produtos.slice()
      .sort((a, b) => num(b.qtde_produto) - num(a.qtde_produto))
      .slice(0, 5)
      .map(p => ({
        nome: p.nome_produto,
        quantidade: num(p.qtde_produto),
        percentual: 0
      })),

    lotes,
    clientes: clientesFormatados,
    entregas,

    alertas: baixas.map(i => ({
      id: i.idInsumo,
      tipo: 'Estoque',
      mensagem: `${i.nome_insumo} abaixo do mínimo`,
      nivel: 'alta'
    })),

    reposicao: baixas.map(i => ({
      nome: i.nome_insumo,
      quantidade: Math.max(0, num(i.qtde_minima_insumo) - num(i.qtde_em_estoque_insumo)),
      unidade: i.unidade_medida_insumo || 'un'
    })),

    fornecedores: fornecedores
      .filter(f => num(f.atraso_dias_fornecedor) > 0)
      .sort((a, b) => num(b.atraso_dias_fornecedor) - num(a.atraso_dias_fornecedor))
      .map(f => ({
        nome: f.nome_fornecedor,
        atraso: `${f.atraso_dias_fornecedor}d`,
        nota: f.nota_fornecedor == null ? '—' : num(f.nota_fornecedor).toFixed(1),
        ultima: dia(f.data_ultima_movimentacao_fornecedor)?.split('-').reverse().join('/') || ''
      })),

    indicadores: [
      { titulo: 'Margem média', valor: soma(financeiroMes, 'receita') > 0 ? `${(soma(financeiroMes, 'lucro') / soma(financeiroMes, 'receita') * 100).toFixed(1)}%` : '0%' },
      { titulo: 'Pedidos cadastrados', valor: String(pedidos.length) },
      { titulo: 'Insumos em atenção', valor: String(baixas.length) },
      { titulo: 'Ordens de produção', valor: String(ordens.length) }
    ]
  };
}

// Mantém o formato e o funcionamento anterior do gerenciamento de metas.
async function atualizarMetas(metas, idFabrica) {
  if (!Number.isSafeInteger(idFabrica) || idFabrica <= 0) {
    throw new Error('Fábrica não identificada.');
  }

  if (!Array.isArray(metas) || metas.length > 6) {
    throw new Error('Lista de metas inválida.');
  }

  await prisma.$transaction(async tx => {
    await tx.meta.deleteMany({
      where: {
        id_fabrica: idFabrica
      }
    });

    if (metas.length) {
      await tx.meta.createMany({
        data: metas.map(meta => ({
          id_fabrica: idFabrica,
          titulo_meta: String(meta.nome || '').trim(),
          qtde_meta: meta.tipo === 'moeda' ? null : Number(meta.objetivo),
          qtde_atual_meta: meta.tipo === 'moeda' ? null : Number(meta.atual),
          valor_alvo_meta: meta.tipo === 'moeda' ? Number(meta.objetivo) : null,
          valor_atual_meta: meta.tipo === 'moeda' ? Number(meta.atual) : null,
          tipo_meta: meta.tipo === 'moeda' ? 'moeda' : 'numero'
        }))
      });
    }

    return null;
  });

  return {
    metas: formatarMetas(
      await prisma.meta.findMany({
        where: {
          id_fabrica: idFabrica
        },
        orderBy: {
          id_meta: 'asc'
        }
      })
    )
  };
}

module.exports = { obterDashboard, atualizarMetas };