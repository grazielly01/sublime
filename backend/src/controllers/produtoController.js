const prisma = require('../config/database');
// A API usa os mesmos nomes dos campos já existentes no schema.prisma.
const categorias = {
    'Doces finos': 'Doces_finos', 'Bolos': 'Bolos', 'Tortas': 'Tortas', 'Sazonais': 'Sazonais',
    'Mousses e cremosos': 'Mousses_e_cremosos', 'Pavês e gelados': 'Pav_s_e_gelados',
    'Cupcakes': 'Cupcakes', 'Cookies/biscoitos': 'Cookies_biscoitos', 'Brownies': 'Brownies',
    'Cheesecakes': 'Cheesecakes', 'Doces de pote': 'Doces_de_pote', 'Trufas/bombons': 'Trufas_bombons',
    'Brigadeiros/enrolados': 'Brigadeiros_enrolados', 'Macarons': 'Macarons', 'Donuts': 'Donuts',
    'Muffins': 'Muffins', 'Pudins': 'Pudins', 'Pães de mel': 'P_es_de_mel', 'Rocamboles': 'Rocamboles',
    'Kits festa': 'Kits_festa', 'Lançamentos': 'Lan_amentos', 'Edição limitada': 'Edi__o_limitada',
    'Linha premium': 'Linha_premium', 'Congelados': 'Congelados', 'Outros': 'Outros'
};
const rotulos = Object.fromEntries(Object.entries(categorias).map(([rotulo, chave]) => [chave, rotulo]));
const textos = { nome_produto: 100, descricao_produto: 65535, receita_produto: 65535, imagem_produto: 500 };
const numeros = { qtde_produto: 9999999999, preco_unit_produto: 9999999999.99, custo_unit_produto: 9999999999.99, margem_lucro_produto: 999.99 };
function formatar(p) {
    return {
        ...p,
        categ_produto: rotulos[p.categ_produto] || p.categ_produto,
        data_validade_produto: p.data_validade_produto?.toISOString().slice(0,10) || null,
        ...Object.fromEntries(Object.keys(numeros).map(campo => [campo, p[campo] == null ? null : Number(p[campo])]))
    };
}
function validar(body, criando) {
    const data = {};
    for (const [campo, limite] of Object.entries(textos)) {
        if (body[campo] === undefined) continue;
        const valor = body[campo] == null ? null : String(body[campo]).trim();
        if (valor && valor.length > limite) throw new Error(`${campo} excede o tamanho permitido.`);
        data[campo] = valor || null;
    }
    if ((criando || body.nome_produto !== undefined) && !data.nome_produto) throw new Error('Informe o nome do produto.');
    for (const [campo, limite] of Object.entries(numeros)) {
        if (body[campo] === undefined) continue;
        if (body[campo] === null || body[campo] === '') { data[campo] = null; continue; }
        const valor = Number(body[campo]);
        if (!Number.isFinite(valor) || Math.abs(valor) > limite || (campo !== 'margem_lucro_produto' && valor < 0) || (campo === 'qtde_produto' && !Number.isInteger(valor))) throw new Error(`${campo} inválido.`);
        data[campo] = valor;
    }
    if (body.categ_produto !== undefined) {
        const valor = body.categ_produto;
        if (valor === null || valor === '') data.categ_produto = null;
        else {
            const categoria = Object.hasOwn(categorias, valor) ? categorias[valor] : Object.hasOwn(rotulos, valor) ? valor : null;
            if (!categoria) throw new Error('Categoria inválida.');
            data.categ_produto = categoria;
        }
    }
    if (body.data_validade_produto !== undefined) {
        const texto = body.data_validade_produto;
        if (texto === null || texto === '') data.data_validade_produto = null;
        else {
            const dt = new Date(`${texto}T00:00:00Z`);
            if (!/^\d{4}-\d{2}-\d{2}$/.test(texto) || !Number.isFinite(dt.getTime()) || dt.toISOString().slice(0,10) !== texto) throw new Error('Validade inválida. Use AAAA-MM-DD.');
            data.data_validade_produto = dt;
        }
    }
    if (!Object.keys(data).length) throw new Error('Informe ao menos um campo.');
    return data;
}
function idValido(req) { const id = Number(req.params.id); return Number.isInteger(id) && id > 0 ? id : null; }
function falha(res, erro, mensagem) {
    console.error(mensagem, erro);
    return res.status(erro?.code === 'P2025' ? 404 : 500).json({ error: erro?.code === 'P2025' ? 'Produto não encontrado.' : mensagem });
}
class ProdutoController {
    async listar(req, res) {
        try {
            const produtos = await prisma.produtos.findMany({ orderBy: { id_produto: 'desc' } });
            return res.json({ data: produtos.map(formatar), total: produtos.length });
        } catch (erro) { return falha(res, erro, 'Erro ao listar produtos.'); }
    }
    async buscar(req, res) {
        const id = idValido(req);
        if (!id) return res.status(400).json({ error: 'ID inválido.' });
        try {
            const produto = await prisma.produtos.findUnique({ where: { id_produto: id } });
            if (!produto) return res.status(404).json({ error: 'Produto não encontrado.' });
            return res.json({ data: formatar(produto) });
        } catch (erro) { return falha(res, erro, 'Erro ao buscar produto.'); }
    }
    async criar(req, res) {
        let data;
        try { data = validar(req.body, true); } catch (erro) { return res.status(400).json({ error: erro.message }); }
        try {
            const produto = await prisma.produtos.create({ data });
            return res.status(201).json({ data: formatar(produto) });
        } catch (erro) { return falha(res, erro, 'Erro ao cadastrar produto.'); }
    }
    async atualizar(req, res) {
        const id = idValido(req);
        if (!id) return res.status(400).json({ error: 'ID inválido.' });
        let data;
        try { data = validar(req.body, false); } catch (erro) { return res.status(400).json({ error: erro.message }); }
        try {
            const produto = await prisma.produtos.update({ where: { id_produto: id }, data });
            return res.json({ data: formatar(produto) });
        } catch (erro) { return falha(res, erro, 'Erro ao editar produto.'); }
    }
    async excluir(req, res) {
        const id = idValido(req);
        if (!id) return res.status(400).json({ error: 'ID inválido.' });
        try {
            await prisma.produtos.delete({ where: { id_produto: id } });
            return res.json({ mensagem: 'Produto excluído.' });
        } catch (erro) { return falha(res, erro, 'Erro ao excluir produto.'); }
    }
}
module.exports = new ProdutoController();
