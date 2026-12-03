const prisma = require('../config/database');

// Mantém os status antigos para não quebrar as outras telas do sistema.
const statusBanco = {
    NA_FILA: 'na_fila',
    AGUARDANDO: 'na_fila',
    EM_ANDAMENTO: 'em_andamento',
    EM_PRODUCAO: 'em_andamento',
    CONCLUIDO: 'concluida',
    CONCLUIDA: 'concluida',
    PRONTO: 'concluida',
    ENTREGUE: 'entregue',
    CANCELADO: 'cancelada'
};

const statusApi = {
    na_fila: 'NA_FILA',
    em_andamento: 'EM_ANDAMENTO',
    concluida: 'CONCLUIDO',
    entregue: 'ENTREGUE',
    cancelada: 'CANCELADO'
};

const ativos = ['NA_FILA', 'EM_ANDAMENTO', 'CONCLUIDO'];

function formatar(o) {
    const prazo = o.prazo_ordem.toISOString().slice(0, 10);

    // As ordens antigas continuam aparecendo mesmo sem a nova lista de itens.
    const itens = Array.isArray(o.itens_ordem)
        ? o.itens_ordem
        : [{ nome: o.nome_produto_ordem, quantidade: o.quantidade_total }];

    return {
        id: o.id_ordem,
        produto: o.nome_produto_ordem,
        cliente: o.nome_cliente_ordem || '',
        itens,
        equipe: 'Equipe não informada',
        quantidadeTotal: o.quantidade_total,
        quantidadeFeita: o.quantidade_feita || 0,
        status: statusApi[o.status_ordem] || 'NA_FILA',
        prazo,
        tempoEstimado: 'Prazo: ' + prazo.split('-').reverse().join('/')
    };
}

function validar(body) {
    const cliente = String(body.cliente || '').trim();
    const chave = body.status || 'NA_FILA';

    const status = Object.hasOwn(statusBanco, chave)
        ? statusBanco[chave]
        : null;

    const texto = String(body.prazo || '');
    const prazo = new Date(`${texto}T00:00:00Z`);

    if (!cliente || cliente.length > 80 || !status || !/^\d{4}-\d{2}-\d{2}$/.test(texto) || !Number.isFinite(prazo.getTime()) || prazo.toISOString().slice(0, 10) !== texto) {
        return null;
    }

    if (!Array.isArray(body.itens) || !body.itens.length || body.itens.length > 200) {
        return null;
    }

    const itens = body.itens.map(i => ({
        nome: String(i?.nome || '').trim(),
        quantidade: Number(i?.quantidade)
    }));

    if (itens.some(i => !i.nome || i.nome.length > 100 || !Number.isInteger(i.quantidade) || i.quantidade < 1 || i.quantidade > 2147483647)) {
        return null;
    }

    const total = itens.reduce((s, i) => s + i.quantidade, 0);

    if (total > 2147483647) return null;

    // O resumo antigo continua disponível para dashboard e calendário.
    return {
        nome_cliente_ordem: cliente,
        itens_ordem: itens,
        nome_produto_ordem: Array.from(itens.map(i => i.nome).join(', ')).slice(0, 100).join(''),
        quantidade_total: total,
        prazo_ordem: prazo,
        status_ordem: status
    };
}

function falha(res, erro, mensagem) {
    console.error(mensagem, erro);

    return res.status(erro?.code === 'P2025' ? 404 : 500).json({
        error: erro?.code === 'P2025'
            ? 'Ordem não encontrada.'
            : mensagem
    });
}

function progresso(atual, dados) {
    const pronto = ['concluida', 'entregue'].includes(dados.status_ordem);

    return {
        quantidade_feita: pronto
            ? dados.quantidade_total
            : dados.status_ordem === 'na_fila'
                ? 0
                : Math.min(atual?.quantidade_feita || 0, dados.quantidade_total),

        data_conclusao_ordem: pronto
            ? atual?.data_conclusao_ordem || new Date()
            : dados.status_ordem === 'cancelada'
                ? atual?.data_conclusao_ordem || null
                : null
    };
}

class ProducaoController {
    async index(req, res) {
        try {
            const ordens = await prisma.ordens_producao.findMany({
                where: {
                    id_fabrica: req.idFabrica
                },
                orderBy: { id_ordem: 'desc' }
            });

            const fila = ordens.map(formatar);

            const produzido = fila.reduce((s, o) => s + o.quantidadeFeita, 0);
            const metaTotal = fila.reduce((s, o) => s + o.quantidadeTotal, 0);

            const hoje = new Intl.DateTimeFormat('sv-SE', {
                timeZone: 'America/Sao_Paulo'
            }).format(new Date());

            return res.json({
                kpis: {
                    metaDia: {
                        produzido,
                        metaTotal,
                        percentualConcluido: metaTotal
                            ? Math.round(produzido / metaTotal * 100)
                            : 0
                    },

                    ordensAtivas: {
                        total: fila.filter(o => ativos.includes(o.status)).length,
                        emAndamento: fila.filter(o => o.status === 'EM_ANDAMENTO').length,
                        naFila: fila.filter(o => o.status === 'NA_FILA').length,
                        concluidas: fila.filter(o => o.status === 'CONCLUIDO').length
                    },

                    entregasPendentes: fila.filter(
                        o => ativos.includes(o.status) && o.prazo <= hoje
                    ).length
                },
                fila
            });

        } catch (erro) {
            return falha(res, erro, 'Erro ao carregar produção.');
        }
    }

    async criar(req, res) {
        try {
            const dados = validar(req.body);

            if (!dados) {
                return res.status(400).json({
                    error: 'Confira cliente, status, produtos, quantidades e prazo.'
                });
            }

            const ordem = await prisma.ordens_producao.create({
                data: {
                    ...dados,
                    ...progresso(null, dados),
                    id_fabrica: req.idFabrica
                }
            });

            return res.status(201).json(formatar(ordem));

        } catch (erro) {
            return falha(res, erro, 'Erro ao cadastrar ordem.');
        }
    }

    async atualizar(req, res) {
        try {
            const id = Number(req.params.id);
            const dados = validar(req.body);

            if (!Number.isInteger(id) || id < 1 || !dados) {
                return res.status(400).json({
                    error: 'Dados da ordem inválidos.'
                });
            }

            const atual = await prisma.ordens_producao.findUnique({
                where: {
                    id_ordem: id,
                    id_fabrica: req.idFabrica
                }
            });

            if (!atual) {
                return res.status(404).json({
                    error: 'Ordem não encontrada.'
                });
            }

            if (dados.quantidade_total < (atual.quantidade_feita || 0) && dados.status_ordem !== 'na_fila') {
                return res.status(400).json({
                    error: 'A quantidade total não pode ser menor que a quantidade já produzida.'
                });
            }

            if (['concluida', 'entregue'].includes(atual.status_ordem) && dados.quantidade_total !== atual.quantidade_total) {
                return res.status(400).json({
                    error: 'Não altere a quantidade de uma ordem concluída.'
                });
            }

            const ordem = await prisma.ordens_producao.update({
                where: {
                    id_ordem: id,
                    id_fabrica: req.idFabrica
                },
                data: {
                    ...dados,
                    ...progresso(atual, dados)
                }
            });

            return res.json(formatar(ordem));

        } catch (erro) {
            return falha(res, erro, 'Erro ao editar ordem.');
        }
    }

    async atualizarStatus(req, res) {
        try {
            const id = Number(req.params.id);

            const chave = String(req.body.status || '')
                .normalize('NFD')
                .replace(/[\u0300-\u036f]/g, '')
                .toUpperCase()
                .replace(/[- ]/g, '_');

            const status = Object.hasOwn(statusBanco, chave)
                ? statusBanco[chave]
                : null;

            if (!Number.isInteger(id) || id < 1 || !status) {
                return res.status(400).json({
                    error: 'ID ou status inválido.'
                });
            }

            const atual = await prisma.ordens_producao.findUnique({
                where: {
                    id_ordem: id,
                    id_fabrica: req.idFabrica
                }
            });

            if (!atual) {
                return res.status(404).json({
                    error: 'Ordem não encontrada.'
                });
            }

            if (['entregue', 'cancelada'].includes(atual.status_ordem)) {
                return res.status(400).json({
                    error: 'A ordem já foi encerrada.'
                });
            }

            if (atual.status_ordem === 'concluida' && !['concluida', 'entregue', 'cancelada'].includes(status)) {
                return res.status(400).json({
                    error: 'A ordem já está concluída.'
                });
            }

            // Concluir lote continua preenchendo toda a quantidade produzida e a data de conclusão.
            const dados = {
                status_ordem: status,
                quantidade_total: atual.quantidade_total
            };

            const ordem = await prisma.ordens_producao.update({
                where: {
                    id_ordem: id,
                    id_fabrica: req.idFabrica
                },
                data: {
                    status_ordem: status,
                    ...progresso(atual, dados)
                }
            });

            return res.json(formatar(ordem));

        } catch (erro) {
            return falha(res, erro, 'Erro ao alterar status da ordem.');
        }
    }

    async excluir(req, res) {
        try {
            const id = Number(req.params.id);

            if (!Number.isInteger(id) || id < 1) {
                return res.status(400).json({
                    error: 'ID inválido.'
                });
            }

            await prisma.ordens_producao.delete({
                where: {
                    id_ordem: id,
                    id_fabrica: req.idFabrica
                }
            });

            return res.json({
                mensagem: 'Ordem excluída.'
            });

        } catch (erro) {
            return falha(res, erro, 'Erro ao excluir ordem.');
        }
    }
}

module.exports = new ProducaoController();