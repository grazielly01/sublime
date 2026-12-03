const prisma = require('../config/database');
const { sincronizarEntrega } = require('../services/pedidoCalendarioService');
const { sincronizarCaixaPedido } = require('../services/pedidoCaixaService');

const statusBanco = {
    AGUARDANDO: 'aguardando', EM_PRODUCAO: 'em_produ__o',
    PRONTO: 'pronto', ENTREGUE: 'entregue', CANCELADO: 'cancelado'
};

function normalizarStatus(status) {
    const chave = String(status || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/ /g, '_');
    return Object.hasOwn(statusBanco, chave) ? statusBanco[chave] : undefined;
}

function formatarStatus(status) {
    if (['em_produ__o', 'em produção', 'em producao'].includes(status)) return 'EM_PRODUCAO';
    return String(status || 'aguardando').toUpperCase();
}

// A listagem traz só os dados necessários, sem carregar os comprovantes (que podem ser grandes).
const selecaoPedido = {
    id_pedido: true, cliente_pedido: true, nome_produto_pedido: true,
    data_entrega_pedido: true, prazo_pedido: true, qtde_produto_pedido: true,
    vlr_total_pedido: true, status_pedido: true, descricao_pedido: true,
    comprovante_tipo_pedido: true,
    id_fabrica: true,
    cliente: { select: { nome_cliente: true } },
    pedido_item: { orderBy: { id_item_pedido: 'asc' } }
};

// Garante que o pedido, o cliente e os produtos pertençam à fábrica.
function filtroPedido(idFabrica) {
    return {
        id_fabrica: idFabrica,
        OR: [
            { cliente_pedido: null },
            { cliente: { is: { id_fabrica: idFabrica } } }
        ],
        pedido_item: {
            every: {
                OR: [
                    { id_produto: null },
                    { produtos: { is: { id_fabrica: idFabrica } } }
                ]
            }
        }
    };
}

// Faz as contas em centavos, sem acumular erros de arredondamento.
const limiteCentavos = 999999999999n;

function centavos(valor) {
    if (valor == null) return null;
    const texto = String(valor);
    if (!/^\d+(\.\d{1,2})?$/.test(texto)) return null;
    const [inteiro, decimal = ''] = texto.split('.');
    return BigInt(inteiro) * 100n + BigInt(decimal.padEnd(2, '0'));
}

function decimal(valor) {
    return (valor / 100n).toString() + '.' + (valor % 100n).toString().padStart(2, '0');
}

function erroDados(mensagem) {
    const erro = new Error(mensagem);
    erro.dadosInvalidos = true;
    throw erro;
}

// Impede alterações em pedidos que tenham vínculos inconsistentes
// com lançamentos financeiros ou eventos de outra fábrica.
async function conferirVinculos(tx, idPedido, idFabrica) {
    const where = {
        id_pedido_origem: idPedido,
        OR: [
            { id_fabrica: null },
            { id_fabrica: { not: idFabrica } }
        ]
    };

    const [entradas, saidas, eventos] = await Promise.all([
        tx.entradas.count({ where }),
        tx.saidas.count({ where }),
        tx.evento.count({ where })
    ]);

    if (entradas || saidas || eventos) {
        erroDados('O pedido possui vínculos inconsistentes. Não foi possível realizar a operação.');
    }
}

function formatar(p) {
    const itens = (p.pedido_item || []).map(item => ({
        idItem: item.id_item_pedido,
        idProduto: item.id_produto,
        nome: item.nome_produto_item,
        quantidade: item.quantidade_item,
        custoUnitario: item.custo_unitario_item == null ? null : Number(item.custo_unitario_item),
        precoUnitario: item.preco_unitario_item == null ? null : Number(item.preco_unitario_item)
    }));

    // Pedidos antigos não têm necessariamente custo registrado. Não inventa um valor para eles.
    const custosConhecidos = itens.length > 0 && p.pedido_item.every(i => centavos(i.custo_unitario_item) != null && Number.isInteger(i.quantidade_item) && i.quantidade_item >= 0);
    const custoCentavos = custosConhecidos ? p.pedido_item.reduce((total, i) => total + centavos(i.custo_unitario_item) * BigInt(i.quantidade_item), 0n) : null;
    const vendaCentavos = centavos(p.vlr_total_pedido);

    return {
        id: p.id_pedido,
        cliente: p.cliente?.nome_cliente || '',
        clienteId: p.cliente_pedido,
        itensCount: p.qtde_produto_pedido ?? (itens.length ? itens.reduce((s, i) => s + i.quantidade, 0) : 1),
        entrega: p.data_entrega_pedido?.toISOString().slice(0, 10) || 'A definir',
        prazo: p.prazo_pedido?.toISOString().slice(0, 16) || p.data_entrega_pedido?.toISOString().slice(0, 10) || '',
        valorTotal: vendaCentavos == null ? null : Number(vendaCentavos) / 100,
        custoTotal: custoCentavos == null ? null : Number(custoCentavos) / 100,
        lucroTotal: custoCentavos == null || vendaCentavos == null ? null : Number(vendaCentavos - custoCentavos) / 100,
        status: formatarStatus(p.status_pedido),
        descricao: p.descricao_pedido || '',
        produto: p.nome_produto_pedido,
        itens,
        temComprovante: Boolean(p.comprovante_tipo_pedido)
    };
}

// Consulta o catálogo de verdade. O preço enviado pelo navegador nunca é usado na conta.
// Ao editar uma linha existente, mantém o custo e o preço originais daquele produto.
async function montarItens(tx, itens, idFabrica, anteriores = []) {
    if (!Array.isArray(itens) || !itens.length || itens.length > 100) erroDados('Informe de 1 a 100 linhas de produtos.');

    const idsUsados = new Set();
    const antigos = new Map(anteriores.map(i => [i.id_item_pedido, i]));
    const idsProdutos = [];

    for (const item of itens) {
        if (!item || !Number.isInteger(item.quantidade) || item.quantidade < 1 || item.quantidade > 2147483647) erroDados('Informe uma quantidade inteira maior que zero para cada produto.');

        if (item.idItem != null) {
            if (!Number.isInteger(item.idItem) || !antigos.has(item.idItem) || idsUsados.has(item.idItem)) erroDados('Item do pedido inválido.');
            idsUsados.add(item.idItem);
        } else {
            if (!Number.isInteger(item.idProduto) || item.idProduto < 1) erroDados('Selecione um produto válido em cada linha.');
            idsProdutos.push(item.idProduto);
        }
    }

    const produtos = idsProdutos.length ? await tx.produtos.findMany({
        where: {
            id_produto: { in: [...new Set(idsProdutos)] },
            id_fabrica: idFabrica
        },
        select: {
            id_produto: true,
            nome_produto: true,
            custo_unit_produto: true,
            preco_unit_produto: true
        }
    }) : [];

    const catalogo = new Map(produtos.map(p => [p.id_produto, p]));

    let quantidade = 0, custoTotal = 0n, vendaTotal = 0n;

    const linhas = itens.map(item => {
        const antigo = item.idItem != null ? antigos.get(item.idItem) : null;
        const produto = antigo ? null : catalogo.get(item.idProduto);

        if (!antigo && !produto) erroDados('Um dos produtos selecionados não existe mais no catálogo.');

        const nome = antigo ? antigo.nome_produto_item : produto.nome_produto;

        const custo = centavos(antigo ? antigo.custo_unitario_item : produto.custo_unit_produto);

        const preco = centavos(antigo ? antigo.preco_unitario_item : produto.preco_unit_produto);

        if (!nome || custo == null || preco == null) erroDados(antigo ? 'Este item antigo não tem custo ou preço registrado. Selecione o produto novamente para atualizar os itens.' : 'O produto ' + (nome || '') + ' está sem custo ou preço válido no catálogo.');

        const subtotal = preco * BigInt(item.quantidade);

        custoTotal += custo * BigInt(item.quantidade);
        vendaTotal += subtotal;
        quantidade += item.quantidade;

        if (quantidade > 2147483647 || custoTotal > limiteCentavos || vendaTotal > limiteCentavos) erroDados('Quantidade ou valor total acima do limite do banco.');

        return {
            idItem: antigo?.id_item_pedido ?? null,
            data: {
                id_produto: antigo ? antigo.id_produto : produto.id_produto,
                nome_produto_item: nome,
                quantidade_item: item.quantidade,
                custo_unitario_item: decimal(custo),
                preco_unitario_item: decimal(preco),
                subtotal_item: decimal(subtotal)
            }
        };
    });

    return {
        linhas,
        quantidade,
        venda: decimal(vendaTotal)
    };
}

// Só aceita comprovantes dos formatos previstos. O arquivo fica no próprio banco.
const formatos = {
    'application/pdf': 'pdf',
    'image/png': 'png',
    'image/jpeg': 'jpg',
    'image/webp': 'webp'
};

function dadosComprovante(file) {
    if (!file) return {};

    const b = file.buffer;
    const tipo = file.mimetype;

    const valido = Buffer.isBuffer(b) && b.length > 0 && b.length <= 10 * 1024 * 1024 && (
        (tipo === 'application/pdf' && b.subarray(0, 5).toString() === '%PDF-') ||
        (tipo === 'image/png' && b.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]))) ||
        (tipo === 'image/jpeg' && b.length >= 3 && b[0] === 255 && b[1] === 216 && b[2] === 255) ||
        (tipo === 'image/webp' && b.length >= 12 && b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WEBP')
    );

    if (!valido) erroDados('Comprovante inválido. Envie PDF, JPG, JPEG, PNG ou WebP de até 10 MB.');

    return {
        comprovante_pedido: b,
        comprovante_tipo_pedido: tipo
    };
}

// DATETIME do MySQL guarda o horário civil informado pelo usuário.
function lerPrazo(valor) {
    if (valor === null || valor === '' || valor === undefined) return { data_entrega_pedido: null, prazo_pedido: null };

    const texto = String(valor);

    if (!/^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/.test(texto)) return null;

    const dia = texto.slice(0, 10);
    const data = new Date(`${dia}T00:00:00Z`);
    const prazo = new Date(`${texto.length === 10 ? texto + 'T00:00' : texto}:00Z`);

    if (!Number.isFinite(data.getTime()) || !Number.isFinite(prazo.getTime()) || data.toISOString().slice(0, 10) !== dia || prazo.toISOString().slice(0, 16) !== (texto.length === 10 ? texto + 'T00:00' : texto)) return null;

    return {
        data_entrega_pedido: data,
        prazo_pedido: prazo
    };
}

function validar(dados, criando = false) {
    const cliente = String(dados.cliente || '').trim();
    const status = normalizarStatus(dados.status || (criando ? 'AGUARDANDO' : ''));
    const descricao = String(dados.descricao || '').trim();
    const prazo = lerPrazo(dados.entrega);

    if (!cliente || cliente.length > 80 || !status || !prazo || descricao.length > 500) return null;

    return { cliente, status, descricao, prazo };
}

async function buscarCliente(tx, nome, idFabrica) {
    return await tx.cliente.findFirst({
        where: {
            nome_cliente: nome,
            id_fabrica: idFabrica
        }
    }) || await tx.cliente.create({
        data: {
            nome_cliente: nome,
            id_fabrica: idFabrica
        }
    });
}

function falha(res, erro, mensagem) {
    if (erro?.dadosInvalidos) return res.status(400).json({ error: erro.message });

    // Não registra o conteúdo do comprovante nem os dados do cliente nos logs.
    console.error(mensagem, erro?.code || erro?.name);

    return res.status(erro?.code === 'P2025' ? 404 : 500).json({
        error: erro?.code === 'P2025' ? 'Pedido não encontrado.' : mensagem
    });
}

class PedidoController {
    async listar(req, res) {
        try {
            const filtro = req.query.status;

            const status = filtro && String(filtro).toUpperCase() !== 'TODOS'
                ? normalizarStatus(filtro)
                : undefined;

            if (filtro && String(filtro).toUpperCase() !== 'TODOS' && !status) {
                return res.status(400).json({ error: 'Status inválido.' });
            }

            const pedidos = await prisma.pedido.findMany({
                where: {
                    ...filtroPedido(req.idFabrica),
                    ...(status ? { status_pedido: status } : {})
                },
                select: selecaoPedido,
                orderBy: { id_pedido: 'desc' }
            });

            return res.json({
                total: pedidos.length,
                data: pedidos.map(formatar)
            });

        } catch (erro) {
            return falha(res, erro, 'Erro ao carregar pedidos.');
        }
    }

    async criar(req, res) {
        try {
            const dados = validar(req.body || {}, true);

            if (!dados || !dados.prazo.data_entrega_pedido) erroDados('Confira cliente, prazo, status e descrição do pedido.');

            const comprovante = dadosComprovante(req.file);

            // Tudo é gravado junto: se um item falhar, o pedido inteiro é desfeito.
            const pedido = await prisma.$transaction(async tx => {
                const calculo = await montarItens(tx, req.body.itens, req.idFabrica);

                const cliente = await buscarCliente(tx, dados.cliente, req.idFabrica);

                const criado = await tx.pedido.create({
                    data: {
                        cliente_pedido: cliente.id_cliente,
                        nome_produto_pedido: calculo.linhas.map(i => i.data.nome_produto_item).join(', ').slice(0, 100),
                        qtde_produto_pedido: calculo.quantidade,
                        status_pedido: dados.status,
                        descricao_pedido: dados.descricao || null,
                        vlr_total_pedido: calculo.venda,
                        data_solicitacao_pedido: new Date(),
                        ...dados.prazo,
                        ...comprovante,
                        id_fabrica: req.idFabrica
                    },
                    select: { id_pedido: true }
                });

                await tx.pedido_item.createMany({
                    data: calculo.linhas.map(i => ({
                        ...i.data,
                        id_pedido: criado.id_pedido
                    }))
                });

                const completo = await tx.pedido.findUniqueOrThrow({
                    where: {
                        id_pedido: criado.id_pedido,
                        ...filtroPedido(req.idFabrica)
                    },
                    select: selecaoPedido
                });

                await sincronizarEntrega(tx, completo);

                // O caixa só recebe o resultado quando o pedido está entregue.
                await sincronizarCaixaPedido(tx, completo);

                return completo;

            }, { timeout: 30000 });

            return res.status(201).json(formatar(pedido));

        } catch (erro) {
            return falha(res, erro, 'Erro ao cadastrar pedido no banco.');
        }
    }

    async atualizar(req, res) {
        try {
            const id = Number(req.params.id);
            const dados = validar(req.body || {});

            if (!Number.isInteger(id) || id < 1 || !dados) {
                return res.status(400).json({ error: 'Dados do pedido inválidos.' });
            }

            const pedido = await prisma.$transaction(async tx => {
                const atual = await tx.pedido.findUnique({
                    where: {
                        id_pedido: id,
                        ...filtroPedido(req.idFabrica)
                    },
                    select: {
                        id_pedido: true,
                        pedido_item: true
                    }
                });

                if (!atual) return null;

                await conferirVinculos(tx, id, req.idFabrica);

                const cliente = await buscarCliente(tx, dados.cliente, req.idFabrica);

                const alteracoes = {
                    cliente_pedido: cliente.id_cliente,
                    status_pedido: dados.status,
                    descricao_pedido: dados.descricao || null,
                    ...dados.prazo
                };

                if (req.body.itens !== undefined) {
                    const calculo = await montarItens(tx, req.body.itens, req.idFabrica, atual.pedido_item);

                    alteracoes.qtde_produto_pedido = calculo.quantidade;
                    alteracoes.vlr_total_pedido = calculo.venda;
                    alteracoes.nome_produto_pedido = calculo.linhas.map(i => i.data.nome_produto_item).join(', ').slice(0, 100);

                    // Preserva os IDs e as descrições dos itens que continuam no pedido.
                    const mantidos = calculo.linhas.filter(i => i.idItem != null).map(i => i.idItem);

                    await tx.pedido_item.deleteMany({
                        where: {
                            id_pedido: id,
                            ...(mantidos.length ? { id_item_pedido: { notIn: mantidos } } : {})
                        }
                    });

                    for (const item of calculo.linhas) {
                        if (item.idItem != null) {
                            await tx.pedido_item.update({
                                where: {
                                    id_item_pedido: item.idItem,
                                    id_pedido: id
                                },
                                data: item.data
                            });
                        } else {
                            await tx.pedido_item.create({
                                data: {
                                    ...item.data,
                                    id_pedido: id
                                }
                            });
                        }
                    }
                } else if (!atual.pedido_item.length && req.body.itensCount !== undefined) {
                    // Mantém a edição de quantidade dos pedidos antigos sem itens vinculados.
                    const quantidade = Number(req.body.itensCount);

                    if (!Number.isInteger(quantidade) || quantidade < 1 || quantidade > 2147483647) erroDados('Quantidade inválida.');

                    alteracoes.qtde_produto_pedido = quantidade;
                }

                // Alterar cliente, prazo ou status não recalcula os preços nem apaga o comprovante.
                const atualizado = await tx.pedido.update({
                    where: {
                        id_pedido: id,
                        ...filtroPedido(req.idFabrica)
                    },
                    data: alteracoes,
                    select: selecaoPedido
                });

                await sincronizarEntrega(tx, atualizado);

                // O caixa só recebe o resultado quando o pedido está entregue.
                await sincronizarCaixaPedido(tx, atualizado);

                return atualizado;

            }, { timeout: 30000 });

            if (!pedido) {
                return res.status(404).json({ error: 'Pedido não encontrado.' });
            }

            return res.json(formatar(pedido));

        } catch (erro) {
            return falha(res, erro, 'Erro ao atualizar pedido.');
        }
    }

    async comprovante(req, res) {
        const id = Number(req.params.id);

        if (!Number.isInteger(id) || id < 1) {
            return res.status(400).json({ error: 'ID inválido.' });
        }

        try {
            const pedido = await prisma.pedido.findUnique({
                where: {
                    id_pedido: id,
                    id_fabrica: req.idFabrica
                },
                select: {
                    comprovante_pedido: true,
                    comprovante_tipo_pedido: true
                }
            });

            if (!pedido?.comprovante_pedido || !Object.hasOwn(formatos, pedido.comprovante_tipo_pedido)) {
                return res.status(404).json({ error: 'Comprovante não encontrado.' });
            }

            // Disponibiliza o arquivo para consulta sem executá-lo dentro da página.
            res.set('Content-Type', pedido.comprovante_tipo_pedido);
            res.set('Content-Disposition', `attachment; filename="comprovante-pedido-${id}.${formatos[pedido.comprovante_tipo_pedido]}"`);
            res.set('X-Content-Type-Options', 'nosniff');
            res.set('Cache-Control', 'private, no-store');

            return res.send(Buffer.from(pedido.comprovante_pedido));

        } catch (erro) {
            return falha(res, erro, 'Erro ao consultar comprovante.');
        }
    }

    async atualizarStatus(req, res) {
        try {
            const id = Number(req.params.id);
            const status = normalizarStatus(req.body.status);

            if (!Number.isInteger(id) || id < 1 || !status) {
                return res.status(400).json({ error: 'ID ou status inválido.' });
            }

            const pedido = await prisma.$transaction(async tx => {
                const atual = await tx.pedido.findUniqueOrThrow({
                    where: {
                        id_pedido: id,
                        ...filtroPedido(req.idFabrica)
                    },
                    select: { id_pedido: true }
                });

                await conferirVinculos(tx, atual.id_pedido, req.idFabrica);

                const atualizado = await tx.pedido.update({
                    where: {
                        id_pedido: id,
                        ...filtroPedido(req.idFabrica)
                    },
                    data: { status_pedido: status },
                    select: selecaoPedido
                });

                await sincronizarEntrega(tx, atualizado);

                // O caixa só recebe o resultado quando o pedido está entregue.
                await sincronizarCaixaPedido(tx, atualizado);

                return atualizado;

            }, { timeout: 30000 });

            return res.json(formatar(pedido));

        } catch (erro) {
            return falha(res, erro, 'Erro ao alterar status do pedido.');
        }
    }

    async excluir(req, res) {
        try {
            const id = Number(req.params.id);

            if (!Number.isInteger(id) || id < 1) {
                return res.status(400).json({ error: 'ID inválido.' });
            }

            await prisma.$transaction(async tx => {
                await tx.pedido.findUniqueOrThrow({
                    where: {
                        id_pedido: id,
                        ...filtroPedido(req.idFabrica)
                    },
                    select: { id_pedido: true }
                });

                await conferirVinculos(tx, id, req.idFabrica);

                // O relacionamento existente remove os itens deste pedido em cascata.
                await tx.pedido.delete({
                    where: {
                        id_pedido: id,
                        id_fabrica: req.idFabrica
                    }
                });
            });

            return res.json({ mensagem: 'Pedido excluído.' });

        } catch (erro) {
            return falha(res, erro, 'Erro ao excluir pedido.');
        }
    }
}

module.exports = new PedidoController();