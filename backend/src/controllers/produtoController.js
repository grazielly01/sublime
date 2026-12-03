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

const textos = {
    nome_produto: 100,
    descricao_produto: 65535,
    receita_produto: 65535,
    imagem_produto: 500
};

const numeros = {
    qtde_produto: 9999999999,
    preco_unit_produto: 9999999999.99,
    custo_unit_produto: 9999999999.99,
    margem_lucro_produto: 999.99
};

// O catálogo recebe só o endereço da foto, nunca os bytes dentro do JSON.
function formatar(p, temImagem = Boolean(p.arquivo_imagem_produto)) {
    const { arquivo_imagem_produto, ...campos } = p;

    return {
        ...campos,
        imagem_produto: temImagem ? `/produtos/${p.id_produto}/imagem` : p.imagem_produto,
        categ_produto: rotulos[p.categ_produto] || p.categ_produto,
        data_validade_produto: p.data_validade_produto?.toISOString().slice(0,10) || null,
        ...Object.fromEntries(Object.keys(numeros).map(campo => [
            campo,
            p[campo] == null ? null : Number(p[campo])
        ]))
    };
}

function validar(body, criando) {
    const data = {};

    for (const [campo, limite] of Object.entries(textos)) {
        if (body[campo] === undefined) continue;

        const valor = body[campo] == null ? null : String(body[campo]).trim();

        if (valor && valor.length > limite) {
            throw new Error(`${campo} excede o tamanho permitido.`);
        }

        data[campo] = valor || null;
    }

    if ((criando || body.nome_produto !== undefined) && !data.nome_produto) {
        throw new Error('Informe o nome do produto.');
    }

    for (const [campo, limite] of Object.entries(numeros)) {
        if (body[campo] === undefined) continue;

        if (body[campo] === null || body[campo] === '') {
            data[campo] = null;
            continue;
        }

        const valor = Number(body[campo]);

        if (
            !Number.isFinite(valor) ||
            Math.abs(valor) > limite ||
            (campo !== 'margem_lucro_produto' && valor < 0) ||
            (campo === 'qtde_produto' && !Number.isInteger(valor))
        ) {
            throw new Error(`${campo} inválido.`);
        }

        data[campo] = valor;
    }

    if (body.categ_produto !== undefined) {
        const valor = body.categ_produto;

        if (valor === null || valor === '') {
            data.categ_produto = null;
        }
        else {
            const categoria = Object.hasOwn(categorias, valor)
                ? categorias[valor]
                : Object.hasOwn(rotulos, valor)
                    ? valor
                    : null;

            if (!categoria) {
                throw new Error('Categoria inválida.');
            }

            data.categ_produto = categoria;
        }
    }

    if (body.data_validade_produto !== undefined) {
        const texto = body.data_validade_produto;

        if (texto === null || texto === '') {
            data.data_validade_produto = null;
        }
        else {
            const dt = new Date(`${texto}T00:00:00Z`);

            if (
                !/^\d{4}-\d{2}-\d{2}$/.test(texto) ||
                !Number.isFinite(dt.getTime()) ||
                dt.toISOString().slice(0,10) !== texto
            ) {
                throw new Error('Validade inválida. Use AAAA-MM-DD.');
            }

            data.data_validade_produto = dt;
        }
    }

    if (!Object.keys(data).length) {
        throw new Error('Informe ao menos um campo.');
    }

    return data;
}

// Confere a assinatura do arquivo, além do tipo informado pelo navegador.
function tipoImagem(bytes) {
    const buffer = Buffer.from(bytes);

    if (
        buffer.length >= 8 &&
        buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
    ) {
        return 'image/png';
    }

    if (
        buffer.length >= 3 &&
        buffer[0] === 255 &&
        buffer[1] === 216 &&
        buffer[2] === 255
    ) {
        return 'image/jpeg';
    }

    return null;
}

function adicionarImagem(data, arquivo) {
    if (!arquivo) return;

    const tipo = tipoImagem(arquivo.buffer);

    if (!tipo || tipo !== arquivo.mimetype) {
        throw new Error('Envie uma imagem JPG, JPEG ou PNG válida.');
    }

    data.arquivo_imagem_produto = new Uint8Array(arquivo.buffer);
}

function idValido(req) {
    const id = Number(req.params.id);

    return Number.isInteger(id) && id > 0 ? id : null;
}

function falha(res, erro, mensagem) {
    console.error(mensagem, erro);

    return res.status(erro?.code === 'P2025' ? 404 : 500).json({
        error: erro?.code === 'P2025'
            ? 'Produto não encontrado.'
            : mensagem
    });
}

class ProdutoController {
    async listar(req, res) {
        try {
            // Evita carregar todas as fotos de uma vez na listagem.
            const produtos = await prisma.produtos.findMany({
                where: {
                    id_fabrica: req.idFabrica
                },
                orderBy: {
                    id_produto: 'desc'
                },
                omit: {
                    arquivo_imagem_produto: true
                }
            });

            const comImagem = await prisma.$queryRaw`
                SELECT id_produto
                FROM produtos
                WHERE arquivo_imagem_produto IS NOT NULL
                AND id_fabrica = ${req.idFabrica}
            `;

            const idsComImagem = new Set(
                comImagem.map(p => Number(p.id_produto))
            );

            return res.json({
                data: produtos.map(p => formatar(p, idsComImagem.has(p.id_produto))),
                total: produtos.length
            });

        } catch (erro) {
            return falha(res, erro, 'Erro ao listar produtos.');
        }
    }

    async buscar(req, res) {
        const id = idValido(req);

        if (!id) {
            return res.status(400).json({
                error: 'ID inválido.'
            });
        }

        try {
            const produto = await prisma.produtos.findUnique({
                where: {
                    id_produto: id,
                    id_fabrica: req.idFabrica
                }
            });

            if (!produto) {
                return res.status(404).json({
                    error: 'Produto não encontrado.'
                });
            }

            return res.json({
                data: formatar(produto)
            });

        } catch (erro) {
            return falha(res, erro, 'Erro ao buscar produto.');
        }
    }

    // O navegador busca a imagem separadamente quando monta o card ou os detalhes.
    async imagem(req, res) {
        const id = idValido(req);

        if (!id) {
            return res.status(400).json({
                error: 'ID inválido.'
            });
        }

        try {
            const produto = await prisma.produtos.findUnique({
                where: {
                    id_produto: id,
                    id_fabrica: req.idFabrica
                },
                select: {
                    arquivo_imagem_produto: true
                }
            });

            if (!produto?.arquivo_imagem_produto) {
                return res.status(404).json({
                    error: 'Imagem não encontrada.'
                });
            }

            const tipo = tipoImagem(produto.arquivo_imagem_produto);

            if (!tipo) {
                return res.status(415).json({
                    error: 'Formato de imagem inválido.'
                });
            }

            res.set('Content-Type', tipo);
            res.set('X-Content-Type-Options', 'nosniff');
            res.set('Cache-Control', 'no-store');

            return res.send(Buffer.from(produto.arquivo_imagem_produto));

        } catch (erro) {
            return falha(res, erro, 'Erro ao buscar imagem.');
        }
    }

    async criar(req, res) {
        let data;

        try {
            data = validar(req.body, true);
            adicionarImagem(data, req.file);

        } catch (erro) {
            return res.status(400).json({
                error: erro.message
            });
        }

        try {
            const produto = await prisma.produtos.create({
                data: {
                    ...data,
                    id_fabrica: req.idFabrica
                }
            });

            return res.status(201).json({
                data: formatar(produto)
            });

        } catch (erro) {
            return falha(res, erro, 'Erro ao cadastrar produto.');
        }
    }

    async atualizar(req, res) {
        const id = idValido(req);

        if (!id) {
            return res.status(400).json({
                error: 'ID inválido.'
            });
        }

        let data;

        try {
            data = validar(req.body, false);
            adicionarImagem(data, req.file);

        } catch (erro) {
            return res.status(400).json({
                error: erro.message
            });
        }

        try {
            const produto = await prisma.produtos.update({
                where: {
                    id_produto: id,
                    id_fabrica: req.idFabrica
                },
                data
            });

            return res.json({
                data: formatar(produto)
            });

        } catch (erro) {
            return falha(res, erro, 'Erro ao editar produto.');
        }
    }

    async excluir(req, res) {
        const id = idValido(req);

        if (!id) {
            return res.status(400).json({
                error: 'ID inválido.'
            });
        }

        try {
            await prisma.produtos.delete({
                where: {
                    id_produto: id,
                    id_fabrica: req.idFabrica
                }
            });

            return res.json({
                mensagem: 'Produto excluído.'
            });

        } catch (erro) {
            return falha(res, erro, 'Erro ao excluir produto.');
        }
    }
}

module.exports = new ProdutoController();