const prisma = require('../config/database');

function formatarTransacaoEntrada(item) {
  return {
    id: `entrada-${item.id_entrada}`,
    numericId: item.id_entrada,
    source: 'entradas',
    description: item.nome_entrada || 'Entrada',
    amount: Number(item.valor_entrada || 0),
    type: 'INCOME',
    category: null,
    date: item.data_entrada ? item.data_entrada.toISOString().slice(0, 10) : null,
    observation: item.obs_entrada,
    comprovante: item.comprovante_entrada,
    // Informa ao frontend quais lançamentos pertencem a pedidos.
    pedidoId: item.id_pedido_origem,
    automatico: item.id_pedido_origem != null,
    categoriaVisual: item.categoria_entrada
  };
}

function formatarTransacaoSaida(item) {
  return {
    id: `saida-${item.id_saida}`,
    numericId: item.id_saida,
    source: 'saidas',
    description: item.nome_saida || 'Saída',
    amount: Number(item.valor_saida || 0),
    type: 'EXPENSE',
    category: item.tipo_saida === 'fixa' ? 'FIXED' : 'VARIABLE',
    date: item.data_saida ? item.data_saida.toISOString().slice(0, 10) : null,
    observation: item.obs_saida,
    comprovante: item.comprovante_saida,
    pedidoId: item.id_pedido_origem,
    automatico: item.id_pedido_origem != null,
    categoriaVisual: item.categoria_saida
  };
}

class CaixaController {
  // Cadastrar entrada ou saída manual (não cria vínculo com pedido).
  async create(req, res) {
    try {
      const { description, amount, type, category, date } = req.body;

      if (!description || amount === undefined || amount === null || !type || !date) {
        return res.status(400).json({
          error: 'Preencha todos os campos obrigatórios.'
        });
      }

      const valor = Number(amount);

      if (!Number.isFinite(valor) || valor <= 0) {
        return res.status(400).json({
          error: 'Informe um valor válido maior que zero.'
        });
      }

      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        return res.status(400).json({
          error: 'Data da transação inválida.'
        });
      }

      if (type === 'INCOME') {
        const item = await prisma.entradas.create({
          data: {
            nome_entrada: description.trim(),
            data_entrada: new Date(`${date}T00:00:00`),
            categoria_entrada: category || null,
            valor_entrada: valor,
            id_fabrica: req.idFabrica
          }
        });

        return res.status(201).json({
          message: 'Transação registrada com sucesso!',
          transaction: formatarTransacaoEntrada(item)
        });
      }

      if (type === 'EXPENSE') {
        if (!['FIXED', 'VARIABLE'].includes(category)) {
          return res.status(400).json({
            error: 'Informe uma categoria válida.'
          });
        }

        const item = await prisma.saidas.create({
          data: {
            nome_saida: description.trim(),
            data_saida: new Date(`${date}T00:00:00`),
            tipo_saida: category === 'FIXED' ? 'fixa' : 'variavel',
            valor_saida: valor,
            id_fabrica: req.idFabrica
          }
        });

        return res.status(201).json({
          message: 'Transação registrada com sucesso!',
          transaction: formatarTransacaoSaida(item)
        });
      }

      return res.status(400).json({
        error: 'Tipo de transação inválido.'
      });

    } catch (error) {
      console.error('Erro no caixaController:', error);

      return res.status(500).json({
        error: 'Erro ao registrar a transação.'
      });
    }
  }

  // A consulta inclui os lançamentos de pedidos e os manuais normalmente.
  async getAll(req, res) {
    try {
      const [entradas, saidas] = await Promise.all([
        prisma.entradas.findMany({
          where: {
            id_fabrica: req.idFabrica
          },
          orderBy: { id_entrada: 'desc' }
        }),

        prisma.saidas.findMany({
          where: {
            id_fabrica: req.idFabrica
          },
          orderBy: { id_saida: 'desc' }
        })
      ]);

      const transacoes = [
        ...entradas.map(formatarTransacaoEntrada),
        ...saidas.map(formatarTransacaoSaida)
      ].sort((a, b) => (b.date || '').localeCompare(a.date || ''));

      return res.json(transacoes);

    } catch (error) {
      console.error('Erro ao listar caixa:', error);

      return res.status(500).json({
        error: 'Erro ao carregar transações do banco de dados.'
      });
    }
  }

  async getById(req, res) {
    try {
      const rawId = String(req.params.id);

      const [source, id] = rawId.includes('-')
        ? rawId.split('-')
        : ['', rawId];

      if (source === 'entrada') {
        const item = await prisma.entradas.findUnique({
          where: {
            id_entrada: Number(id),
            id_fabrica: req.idFabrica
          }
        });

        return item
          ? res.json(formatarTransacaoEntrada(item))
          : res.status(404).json({ error: 'Transação não encontrada.' });
      }

      if (source === 'saida') {
        const item = await prisma.saidas.findUnique({
          where: {
            id_saida: Number(id),
            id_fabrica: req.idFabrica
          }
        });

        return item
          ? res.json(formatarTransacaoSaida(item))
          : res.status(404).json({ error: 'Transação não encontrada.' });
      }

      const numericId = Number(rawId);

      const entrada = await prisma.entradas.findUnique({
        where: {
          id_entrada: numericId,
          id_fabrica: req.idFabrica
        }
      });

      if (entrada) return res.json(formatarTransacaoEntrada(entrada));

      const saida = await prisma.saidas.findUnique({
        where: {
          id_saida: numericId,
          id_fabrica: req.idFabrica
        }
      });

      return saida
        ? res.json(formatarTransacaoSaida(saida))
        : res.status(404).json({ error: 'Transação não encontrada.' });

    } catch (error) {
      return res.status(500).json({
        error: 'Erro ao buscar transação.'
      });
    }
  }

  // Lançamentos automáticos são alterados na página de pedidos, não no caixa.
  async delete(req, res) {
    try {
      const rawId = String(req.params.id);

      const match = /^(?:(entrada|saida)-)?(\d+)$/.exec(rawId);

      if (!match || !Number.isSafeInteger(Number(match[2])) || Number(match[2]) < 1) {
        return res.status(400).json({ error: 'ID inválido.' });
      }

      const [, source, textoId] = match;
      const id = Number(textoId);

      const resultado = await prisma.$transaction(async tx => {
        const entrada = source !== 'saida'
          ? await tx.entradas.findUnique({
              where: {
                id_entrada: id,
                id_fabrica: req.idFabrica
              }
            })
          : null;

        const saida = !entrada && source !== 'entrada'
          ? await tx.saidas.findUnique({
              where: {
                id_saida: id,
                id_fabrica: req.idFabrica
              }
            })
          : null;

        const item = entrada || saida;

        if (!item) return 'nao_encontrado';

        if (item.id_pedido_origem != null) return 'automatico';

        // O filtro garante que apenas um registro manual
        // pertencente à fábrica seja excluído.
        const removido = entrada
          ? await tx.entradas.deleteMany({
              where: {
                id_entrada: id,
                id_pedido_origem: null,
                id_fabrica: req.idFabrica
              }
            })
          : await tx.saidas.deleteMany({
              where: {
                id_saida: id,
                id_pedido_origem: null,
                id_fabrica: req.idFabrica
              }
            });

        return removido.count ? 'ok' : 'nao_encontrado';
      });

      if (resultado === 'automatico') {
        return res.status(409).json({
          error: 'Este lançamento pertence a um pedido. Altere o pedido na página de Pedidos.'
        });
      }

      if (resultado === 'nao_encontrado') {
        return res.status(404).json({
          error: 'Transação não encontrada.'
        });
      }

      return res.json({
        message: 'Transação excluída com sucesso!'
      });

    } catch (error) {
      console.error('Erro ao excluir transação:', error);

      return res.status(500).json({
        error: 'Erro ao excluir transação.'
      });
    }
  }
}

module.exports = new CaixaController();