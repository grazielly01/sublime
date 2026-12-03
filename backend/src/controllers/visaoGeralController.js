// Importa a conexão com o banco de dados
const prisma = require('../config/database');
const DashboardService = require('../services/dashboardService');

const statusPedidosAbertos = ['aguardando', 'em_produ__o', 'pronto'];
const statusOrdensAtivas = ['na_fila', 'em_andamento', 'concluida'];

const rotulosStatus = {
    aguardando: 'Aguardando',
    em_produ__o: 'Em produção',
    pronto: 'Pronto',
    entregue: 'Entregue',
    cancelado: 'Cancelado'
};

// As datas do caixa são datas civis. Calcula o mês em São Paulo,
// mesmo que o servidor esteja em outro fuso horário.
function periodosDoMes(agora = new Date()) {
    const partes = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'America/Sao_Paulo',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
    }).formatToParts(agora);

    const p = Object.fromEntries(partes.map(item => [item.type, item.value]));

    const ano = Number(p.year);
    const mes = Number(p.month);

    return {
        anterior: new Date(Date.UTC(ano, mes - 2, 1)),
        inicio: new Date(Date.UTC(ano, mes - 1, 1)),
        fim: new Date(Date.UTC(ano, mes, 1)),
        hoje: new Date(`${p.year}-${p.month}-${p.day}T00:00:00Z`)
    };
}

function normalizarNome(nome) {
    return String(nome || '').trim().normalize('NFC').toLocaleLowerCase('pt-BR').replace(/\s+/g, ' ');
}

// Trabalha com centavos inteiros para não acumular erros de arredondamento.
function centavos(valor) {
    if (valor == null) return null;

    const texto = String(valor);

    if (!/^\d+(\.\d{1,2})?$/.test(texto)) return null;

    const [inteiro, fracao = ''] = texto.split('.');

    return BigInt(inteiro) * 100n + BigInt(fracao.padEnd(2, '0'));
}

function formatarPrazo(pedido) {
    // Usa o mesmo prazo mostrado na página de pedidos.
    const data = pedido.prazo_pedido || pedido.data_entrega_pedido;

    if (!data) return 'A definir';

    const iso = data.toISOString();
    const dia = iso.slice(0, 10).split('-').reverse().join('/');
    const hora = iso.slice(11, 16);

    return pedido.prazo_pedido && hora !== '00:00'
        ? `${dia} ${hora}h`
        : dia;
}

function formatarPedido(pedido) {
    const itens = pedido.pedido_item || [];

    return {
        id: pedido.id_pedido,
        cliente: pedido.cliente?.nome_cliente || 'Cliente não informado',
        itens: itens.length
            ? itens.map(item => `${item.quantidade_item} x ${item.nome_produto_item}`).join(', ')
            : [pedido.qtde_produto_pedido, pedido.nome_produto_pedido].filter(v => v != null && v !== '').join(' ') || pedido.descricao_pedido || 'Produtos não informados',
        status: rotulosStatus[pedido.status_pedido] || 'Não informado',
        horario: formatarPrazo(pedido)
    };
}

function montarRanking(produtos, ordens, pedidos) {
    const porId = new Map();
    const porNome = new Map();

    for (const produto of produtos) {
        const dados = {
            produto,
            produzidos: 0,
            lucro: 0n,
            lucroIncompleto: false
        };

        porId.set(produto.id_produto, dados);

        const nome = normalizarNome(produto.nome_produto);

        if (nome) {
            // Se houver nomes iguais, não atribui a produção ao produto errado.
            porNome.set(nome, porNome.has(nome) ? null : dados);
        }
    }

    const acharProduto = (id, nome) => id != null
        ? porId.get(Number(id))
        : porNome.get(normalizarNome(nome));

    // As ordens guardam a composição em JSON e o total realmente produzido.
    // Lotes completos contam todos os itens; em um lote de um único produto,
    // uma quantidade parcial também pode ser atribuída com segurança.
    for (const ordem of ordens) {
        const feita = Number(ordem.quantidade_feita ?? 0);
        const total = Number(ordem.quantidade_total);

        if (!Number.isSafeInteger(feita) || feita <= 0 || !Number.isSafeInteger(total) || total <= 0) continue;

        const itens = Array.isArray(ordem.itens_ordem) && ordem.itens_ordem.length
            ? ordem.itens_ordem
            : [{ nome: ordem.nome_produto_ordem, quantidade: total }];

        if (itens.some(i => !i || !Number.isSafeInteger(Number(i.quantidade)) || Number(i.quantidade) <= 0)) continue;

        if (itens.reduce((s, i) => s + Number(i.quantidade), 0) !== total) continue;

        if (feita < total && itens.length > 1) continue;

        for (const item of itens) {
            const dados = acharProduto(
                item.id_produto ?? item.idProduto ?? item.produtoId,
                item.nome
            );

            if (dados) {
                dados.produzidos += feita >= total
                    ? Number(item.quantidade)
                    : feita;
            }
        }
    }

    // Considera somente os itens de pedidos entregues e os preços históricos.
    // Não usa o preço atual do catálogo para recalcular pedidos antigos.
    for (const pedido of pedidos) {
        if (pedido.status_pedido !== 'entregue') continue;

        if (!pedido.pedido_item.length) {
            // Pedido antigo sem itens: não inventa um lucro para ele.
            const dados = acharProduto(null, pedido.nome_produto_pedido);

            if (dados) dados.lucroIncompleto = true;
        }

        for (const item of pedido.pedido_item) {
            const dados = acharProduto(item.id_produto, item.nome_produto_item);

            if (!dados) continue;

            const quantidade = item.quantidade_item;
            const custo = centavos(item.custo_unitario_item);
            const preco = centavos(item.preco_unitario_item);
            const subtotal = centavos(item.subtotal_item);

            if (!Number.isSafeInteger(quantidade) || quantidade <= 0 || custo === null || (subtotal === null && preco === null)) {
                dados.lucroIncompleto = true;
                continue;
            }

            const venda = subtotal ?? preco * BigInt(quantidade);

            dados.lucro += venda - custo * BigInt(quantidade);
        }
    }

    // Mantém os quatro primeiros do ranking, como no visual original.
    return [...porId.values()]
        .filter(d => d.produto.nome_produto && d.produto.margem_lucro_produto != null && Number.isFinite(Number(d.produto.margem_lucro_produto)))
        .sort((a, b) => Number(b.produto.margem_lucro_produto) - Number(a.produto.margem_lucro_produto) || a.produto.id_produto - b.produto.id_produto)
        .slice(0, 4)
        .map((d, i) => ({
            id: d.produto.id_produto,
            posicao: `${i + 1}º`,
            nome: d.produto.nome_produto,
            margem: Number(d.produto.margem_lucro_produto),
            produzidos: d.produzidos,
            lucro: d.lucroIncompleto ? null : Number(d.lucro) / 100
        }));
}

// Usa a mesma fonte financeira do Dashboard para que os dois faturamentos coincidam.
async function buscarFaturamento(periodo, idFabrica) {
    try {
        const dashboard = await DashboardService.obterDashboard(idFabrica);

        if (!Array.isArray(dashboard.historicoFinanceiro)) {
            throw new Error('Histórico financeiro indisponível.');
        }

        const inicio = periodo.inicio.toISOString().slice(0, 10);
        const anterior = periodo.anterior.toISOString().slice(0, 10);
        const hoje = periodo.hoje.toISOString().slice(0, 10);

        const somar = (de, ate, incluirFim) => dashboard.historicoFinanceiro
            .filter(f => typeof f.data === 'string' && f.data >= de && (incluirFim ? f.data <= ate : f.data < ate))
            .reduce((total, f) => total + Math.round(Number(f.receita || 0) * 100), 0) / 100;

        const faturamentoMes = somar(inicio, hoje, true);
        const faturamentoAnterior = somar(anterior, inicio, false);

        return {
            faturamentoMes,
            variacaoFaturamento: faturamentoAnterior > 0
                ? (faturamentoMes - faturamentoAnterior) / faturamentoAnterior * 100
                : null
        };
    } catch (erro) {
        // Uma falha no Dashboard não impede os demais indicadores da Visão Geral.
        console.error('Erro ao compartilhar faturamento do Dashboard:', erro);

        return {
            faturamentoMes: null,
            variacaoFaturamento: null
        };
    }
}

// As metas são as mesmas cadastradas no Dashboard; não cria registros fictícios.
function formatarMeta(meta) {
    const moeda = meta.tipo_meta === 'moeda';
    const atual = moeda ? meta.valor_atual_meta : meta.qtde_atual_meta;
    const objetivo = moeda ? meta.valor_alvo_meta : meta.qtde_meta;

    const formatar = v => moeda
        ? Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
        : Number(v).toLocaleString('pt-BR');

    const temObjetivo = objetivo != null && Number(objetivo) > 0;
    const temAtual = atual != null;

    const status = !temObjetivo || !temAtual
        ? null
        : Number(atual) >= Number(objetivo)
            ? 'Pronto'
            : Number(atual) > 0
                ? 'Em andamento'
                : 'Aguardando';

    const progresso = temObjetivo && temAtual
        ? `${formatar(atual)} de ${formatar(objetivo)} (${Math.round(Number(atual) / Number(objetivo) * 100)}%)`
        : 'Progresso não informado';

    return {
        id: meta.id_meta,
        titulo: meta.titulo_meta || 'Meta',
        descricao: meta.descricao_meta
            ? `${meta.descricao_meta} — ${progresso}`
            : progresso,
        status,
        horario: meta.prazo_meta
            ? meta.prazo_meta.toISOString().slice(0, 10).split('-').reverse().join('/')
            : 'Sem prazo definido'
    };
}

// Busca os totais que aparecem nos cards da Visão Geral.
async function obterResumoKpis(req, res) {
    try {
        const idFabrica = req.idFabrica;

        if (!Number.isSafeInteger(idFabrica) || idFabrica <= 0) {
            return res.status(403).json({
                message: 'Fábrica não identificada.'
            });
        }

        const periodo = periodosDoMes();

        // Seleciona só o que a página usa; não carrega imagens ou comprovantes.
        const [insumos, pedidos, ordens, produtos, financeiro, metas] = await Promise.all([

            prisma.insumos.findMany({
                where: {
                    id_fabrica: idFabrica
                },
                select: {
                    qtde_em_estoque_insumo: true,
                    qtde_minima_insumo: true
                }
            }),

            prisma.pedido.findMany({
                where: {
                    id_fabrica: idFabrica,
                    OR: [
                        { cliente_pedido: null },
                        { cliente: { is: { id_fabrica: idFabrica } } }
                    ]
                },
                orderBy: {
                    id_pedido: 'desc'
                },
                select: {
                    id_pedido: true,
                    status_pedido: true,
                    data_solicitacao_pedido: true,
                    data_entrega_pedido: true,
                    prazo_pedido: true,
                    qtde_produto_pedido: true,
                    nome_produto_pedido: true,
                    descricao_pedido: true,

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
                        orderBy: {
                            id_item_pedido: 'asc'
                        },
                        select: {
                            id_produto: true,
                            nome_produto_item: true,
                            quantidade_item: true,
                            custo_unitario_item: true,
                            preco_unitario_item: true,
                            subtotal_item: true
                        }
                    }
                }
            }),

            prisma.ordens_producao.findMany({
                where: {
                    id_fabrica: idFabrica
                },
                select: {
                    status_ordem: true,
                    nome_produto_ordem: true,
                    itens_ordem: true,
                    quantidade_total: true,
                    quantidade_feita: true
                }
            }),

            prisma.produtos.findMany({
                where: {
                    id_fabrica: idFabrica
                },
                select: {
                    id_produto: true,
                    nome_produto: true,
                    margem_lucro_produto: true
                }
            }),

            buscarFaturamento(periodo, idFabrica),

            prisma.meta.findMany({
                where: {
                    id_fabrica: idFabrica
                },
                orderBy: {
                    id_meta: 'asc'
                }
            })
        ]);

        const { faturamentoMes, variacaoFaturamento } = financeiro;

        const abertos = pedidos.filter(p => statusPedidosAbertos.includes(p.status_pedido));

        const itensEmBaixa = insumos.filter(insumo =>
            Number(insumo.qtde_em_estoque_insumo || 0) <= Number(insumo.qtde_minima_insumo || 0)
        ).length;

        return res.status(200).json({
            data: {
                pedidosAbertos: abertos.length,
                pedidosAbertosHoje: abertos.filter(p => p.data_solicitacao_pedido?.toISOString().slice(0, 10) === periodo.hoje.toISOString().slice(0, 10)).length,
                itensEmBaixa,
                totalInsumos: insumos.length,
                faturamentoMes,
                variacaoFaturamento,
                producaoEmAndamento: ordens.filter(o => statusOrdensAtivas.includes(o.status_ordem)).length,
                pedidosRecentes: pedidos.map(formatarPedido),
                produtosLucrativos: montarRanking(produtos, ordens, pedidos),
                metas: metas.map(formatarMeta)
            }
        });

    } catch (erro) {
        console.error('Erro ao buscar indicadores da Visão Geral:', erro);

        return res.status(500).json({
            message: 'Não foi possível carregar os indicadores da Visão Geral.'
        });
    }
}

module.exports = { obterResumoKpis };