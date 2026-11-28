const prisma = require('../config/database');
const statusBanco = { NA_FILA: 'na_fila', EM_ANDAMENTO: 'em_andamento', CONCLUIDO: 'concluida', CONCLUIDA: 'concluida' };
function formatar(o) {
    const prazo = o.prazo_ordem.toISOString().slice(0, 10);
    return {
        id: o.id_ordem, produto: o.nome_produto_ordem,
        equipe: 'Equipe não informada', quantidadeTotal: o.quantidade_total,
        quantidadeFeita: o.quantidade_feita || 0,
        status: o.status_ordem === 'concluida' ? 'CONCLUIDO' : o.status_ordem === 'em_andamento' ? 'EM_ANDAMENTO' : 'NA_FILA',
        prazo, tempoEstimado: 'Prazo: ' + prazo.split('-').reverse().join('/')
    };
}
function validar(body) {
    const produto = String(body.produto || '').trim();
    const quantidade = Number(body.quantidadeTotal);
    const texto = String(body.prazo || '');
    const prazo = new Date(`${texto}T00:00:00Z`);
    if (!produto || produto.length > 100 || !Number.isInteger(quantidade) || quantidade < 1 || quantidade > 2147483647 || !/^\d{4}-\d{2}-\d{2}$/.test(texto) || !Number.isFinite(prazo.getTime()) || prazo.toISOString().slice(0,10) !== texto) return null;
    return { nome_produto_ordem: produto, quantidade_total: quantidade, prazo_ordem: prazo };
}
function falha(res, erro, mensagem) {
    console.error(mensagem, erro);
    return res.status(erro?.code === 'P2025' ? 404 : 500).json({ error: erro?.code === 'P2025' ? 'Ordem não encontrada.' : mensagem });
}
class ProducaoController {
    async index(req, res) {
        try {
            const ordens = await prisma.ordens_producao.findMany({ orderBy: { id_ordem: 'desc' } });
            const fila = ordens.map(formatar);
            const produzido = fila.reduce((s, o) => s + o.quantidadeFeita, 0);
            const metaTotal = fila.reduce((s, o) => s + o.quantidadeTotal, 0);
            return res.json({ kpis: {
                metaDia: { produzido, metaTotal, percentualConcluido: metaTotal ? Math.round(produzido / metaTotal * 100) : 0 },
                ordensAtivas: { total: fila.length, emAndamento: fila.filter(o => o.status === 'EM_ANDAMENTO').length, naFila: fila.filter(o => o.status === 'NA_FILA').length, concluidas: fila.filter(o => o.status === 'CONCLUIDO').length },
                perdasHoje: { percentual: null, dentroDoEsperado: null }
            }, fila });
        } catch (erro) { return falha(res, erro, 'Erro ao carregar produção.'); }
    }
    async criar(req, res) {
        try {
            const dados = validar(req.body);
            if (!dados) return res.status(400).json({ error: 'Informe produto, quantidade inteira positiva e prazo válido.' });
            const ordem = await prisma.ordens_producao.create({ data: { ...dados, quantidade_feita: 0, status_ordem: 'na_fila' } });
            return res.status(201).json(formatar(ordem));
        } catch (erro) { return falha(res, erro, 'Erro ao cadastrar ordem.'); }
    }
    async atualizar(req, res) {
        try {
            const id = Number(req.params.id);
            const dados = validar(req.body);
            if (!Number.isInteger(id) || id < 1 || !dados) return res.status(400).json({ error: 'Dados da ordem inválidos.' });
            const atual = await prisma.ordens_producao.findUnique({ where: { id_ordem: id } });
            if (!atual) return res.status(404).json({ error: 'Ordem não encontrada.' });
            if (dados.quantidade_total < (atual.quantidade_feita || 0)) return res.status(400).json({ error: 'A quantidade total não pode ser menor que a quantidade já produzida.' });
            if (atual.status_ordem === 'concluida' && dados.quantidade_total !== atual.quantidade_total) return res.status(400).json({ error: 'Não altere a quantidade de uma ordem concluída.' });
            const ordem = await prisma.ordens_producao.update({ where: { id_ordem: id }, data: dados });
            return res.json(formatar(ordem));
        } catch (erro) { return falha(res, erro, 'Erro ao editar ordem.'); }
    }
    async atualizarStatus(req, res) {
        try {
            const id = Number(req.params.id);
            const chave = String(req.body.status || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[- ]/g, '_');
            const status = statusBanco[chave];
            if (!Number.isInteger(id) || id < 1 || !status) return res.status(400).json({ error: 'ID ou status inválido.' });
            const atual = await prisma.ordens_producao.findUnique({ where: { id_ordem: id } });
            if (!atual) return res.status(404).json({ error: 'Ordem não encontrada.' });
            if (atual.status_ordem === 'concluida' && status !== 'concluida') return res.status(400).json({ error: 'A ordem já está concluída.' });
            const ordem = await prisma.ordens_producao.update({ where: { id_ordem: id }, data: {
                status_ordem: status,
                quantidade_feita: status === 'concluida' ? atual.quantidade_total : atual.quantidade_feita,
                ...(status === 'concluida' ? { data_conclusao_ordem: atual.data_conclusao_ordem || new Date() } : {})
            } });
            return res.json(formatar(ordem));
        } catch (erro) { return falha(res, erro, 'Erro ao alterar status da ordem.'); }
    }
    async excluir(req, res) {
        try {
            const id = Number(req.params.id);
            if (!Number.isInteger(id) || id < 1) return res.status(400).json({ error: 'ID inválido.' });
            await prisma.ordens_producao.delete({ where: { id_ordem: id } });
            return res.json({ mensagem: 'Ordem excluída.' });
        } catch (erro) { return falha(res, erro, 'Erro ao excluir ordem.'); }
    }
}
module.exports = new ProducaoController();
