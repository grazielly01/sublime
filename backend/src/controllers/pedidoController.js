const prisma = require('../config/database');

const statusBanco = {
    AGUARDANDO: 'aguardando', EM_PRODUCAO: 'em_produ__o',
    PRONTO: 'pronto', ENTREGUE: 'entregue', CANCELADO: 'cancelado'
};
function normalizarStatus(status) {
    const chave = String(status || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/ /g, '_');
    return statusBanco[chave];
}
function formatarStatus(status) {
    if (['em_produ__o', 'em produção', 'em producao'].includes(status)) return 'EM_PRODUCAO';
    return String(status || 'aguardando').toUpperCase();
}
function formatar(p) {
    return {
        id: p.id_pedido,
        cliente: p.cliente?.nome_cliente || '',
        clienteId: p.cliente_pedido,
        itensCount: p.qtde_produto_pedido ?? p.pedido_item?.length ?? 1,
        entrega: p.data_entrega_pedido?.toISOString().slice(0, 10) || 'A definir',
        prazo: p.prazo_pedido?.toISOString().slice(0, 16) || p.data_entrega_pedido?.toISOString().slice(0, 10) || '',
        valorTotal: Number(p.vlr_total_pedido || 0),
        status: formatarStatus(p.status_pedido),
        descricao: p.descricao_pedido || '',
        produto: p.nome_produto_pedido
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
    return { data_entrega_pedido: data, prazo_pedido: prazo };
}
function validar(dados, criando = false) {
    const cliente = String(dados.cliente || '').trim();
    const quantidade = Number(dados.itensCount);
    const status = normalizarStatus(dados.status || (criando ? 'AGUARDANDO' : ''));
    const descricao = String(dados.descricao || '').trim();
    const prazo = lerPrazo(dados.entrega);
    if (!cliente || cliente.length > 80 || !Number.isInteger(quantidade) || quantidade < 1 || quantidade > 2147483647 || !status || !prazo || descricao.length > 500) return null;
    return { cliente, quantidade, status, descricao, prazo };
}
async function buscarCliente(tx, nome) {
    return await tx.cliente.findFirst({ where: { nome_cliente: nome } }) || await tx.cliente.create({ data: { nome_cliente: nome } });
}
function falha(res, erro, mensagem) {
    console.error(mensagem, erro);
    return res.status(erro?.code === 'P2025' ? 404 : 500).json({ error: erro?.code === 'P2025' ? 'Pedido não encontrado.' : mensagem });
}
class PedidoController {
    async listar(req, res) {
        try {
            const filtro = req.query.status;
            const status = filtro && String(filtro).toUpperCase() !== 'TODOS' ? normalizarStatus(filtro) : undefined;
            if (filtro && String(filtro).toUpperCase() !== 'TODOS' && !status) return res.status(400).json({ error: 'Status inválido.' });
            const pedidos = await prisma.pedido.findMany({ where: status ? { status_pedido: status } : undefined, include: { cliente: true, pedido_item: true }, orderBy: { id_pedido: 'desc' } });
            return res.json({ total: pedidos.length, data: pedidos.map(formatar) });
        } catch (erro) { return falha(res, erro, 'Erro ao carregar pedidos.'); }
    }
    async criar(req, res) {
        try {
            const dados = validar(req.body, true);
            const valor = Number(req.body.valorTotal);
            if (!dados || req.body.valorTotal === undefined || !Number.isFinite(valor) || valor < 0) return res.status(400).json({ error: 'Confira cliente, quantidade, prazo, status e valor do pedido.' });
            const pedido = await prisma.$transaction(async tx => {
                const cliente = await buscarCliente(tx, dados.cliente);
                return tx.pedido.create({ data: {
                    cliente_pedido: cliente.id_cliente, nome_produto_pedido: dados.descricao.slice(0, 100) || 'Pedido',
                    qtde_produto_pedido: dados.quantidade, status_pedido: dados.status, descricao_pedido: dados.descricao || null,
                    vlr_total_pedido: valor, data_solicitacao_pedido: new Date(), ...dados.prazo
                }, include: { cliente: true } });
            });
            return res.status(201).json(formatar(pedido));
        } catch (erro) { return falha(res, erro, 'Erro ao cadastrar pedido no banco.'); }
    }
    async atualizar(req, res) {
        try {
            const id = Number(req.params.id);
            const dados = validar(req.body);
            if (!Number.isInteger(id) || id < 1 || !dados) return res.status(400).json({ error: 'Dados do pedido inválidos.' });
            const pedido = await prisma.$transaction(async tx => {
                const atual = await tx.pedido.findUnique({ where: { id_pedido: id } });
                if (!atual) return null;
                const cliente = await buscarCliente(tx, dados.cliente);
                return tx.pedido.update({ where: { id_pedido: id }, data: {
                    cliente_pedido: cliente.id_cliente, qtde_produto_pedido: dados.quantidade,
                    status_pedido: dados.status, descricao_pedido: dados.descricao || null, ...dados.prazo
                }, include: { cliente: true } });
            });
            if (!pedido) return res.status(404).json({ error: 'Pedido não encontrado.' });
            return res.json(formatar(pedido));
        } catch (erro) { return falha(res, erro, 'Erro ao atualizar pedido.'); }
    }
    async atualizarStatus(req, res) {
        try {
            const id = Number(req.params.id);
            const status = normalizarStatus(req.body.status);
            if (!Number.isInteger(id) || id < 1 || !status) return res.status(400).json({ error: 'ID ou status inválido.' });
            const pedido = await prisma.pedido.update({ where: { id_pedido: id }, data: { status_pedido: status }, include: { cliente: true } });
            return res.json(formatar(pedido));
        } catch (erro) { return falha(res, erro, 'Erro ao alterar status do pedido.'); }
    }
    async excluir(req, res) {
        try {
            const id = Number(req.params.id);
            if (!Number.isInteger(id) || id < 1) return res.status(400).json({ error: 'ID inválido.' });
            // O relacionamento existente remove os itens deste pedido em cascata.
            await prisma.pedido.delete({ where: { id_pedido: id } });
            return res.json({ mensagem: 'Pedido excluído.' });
        } catch (erro) { return falha(res, erro, 'Erro ao excluir pedido.'); }
    }
}
module.exports = new PedidoController();
