
const prisma = require('../config/database');
const { evento_categoria_evento } = require('@prisma/client');

const categorias = {
  producao: evento_categoria_evento.produ__o,
  entrega: evento_categoria_evento.entrega,
  compra: evento_categoria_evento.compra,
  pagamento: evento_categoria_evento.pagamento,
  outro: evento_categoria_evento.outro
};

const normalizar = v => String(v || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

const diaISO = v => v ? new Date(v).toISOString().slice(0, 10) : null;

function formatar(id, data, titulo, categoria, descricao, origem) {
  if (!data) return null;

  const [ano, mes, dia] = diaISO(data).split('-').map(Number);

  return {
    id,
    dia,
    mes: mes - 1,
    ano,
    titulo,
    categoria,
    descricao: descricao || '',
    ...(origem ? { origem } : {})
  };
}

// A entrega agora é um registro real da tabela evento, não uma cópia virtual.
function evento(e) {
  return formatar(
    e.id_evento,
    e.data_inicio_evento,
    e.titulo_evento || 'Evento',
    Object.keys(categorias).find(k => categorias[k] === e.categoria_evento) || 'outro',
    e.descricao_evento,
    e.id_pedido_origem != null ? 'pedido' : undefined
  );
}

function validar(body) {
  const titulo = String(body.titulo || '').trim();
  const prazo = String(body.prazo || '');
  const inicio = new Date(`${prazo}T00:00:00Z`);
  const categoria = categorias[normalizar(body.categoria)];
  const descricao = String(body.descricao || '').trim();

  if (!titulo || titulo.length > 80 || descricao.length > 255 || !categoria || !/^\d{4}-\d{2}-\d{2}$/.test(prazo) || !Number.isFinite(inicio.getTime()) || diaISO(inicio) !== prazo) {
    throw new Error('Informe título (até 80 caracteres), prazo válido, categoria e descrição de até 255 caracteres.');
  }

  return {
    titulo_evento: titulo,
    data_inicio_evento: inicio,
    data_fim_evento: inicio,
    categoria_evento: categoria,
    descricao_evento: descricao || null
  };
}

function idValido(req) {
  const id = Number(req.params.id);

  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function falha(res, e) {
  console.error('Calendário:', e);

  return res.status(e.code === 'P2025' ? 404 : 500).json({
    error: e.code === 'P2025'
      ? 'Evento não encontrado.'
      : 'Erro ao acessar o calendário.'
  });
}

class CalendarioController {
  async listar(req, res) {
    try {
      const [eventos, ordens] = await Promise.all([
        prisma.evento.findMany({
          where: {
            id_fabrica: req.idFabrica
          }
        }),

        prisma.ordens_producao.findMany({
          where: {
            id_fabrica: req.idFabrica
          }
        })
      ]);

      // Mantém as ordens de produção como antes.
      // Não consulta pedidos novamente para não duplicar entregas.
      const data = [
        ...eventos.map(evento),

        ...ordens.map(o => formatar(
          `ordem-${o.id_ordem}`,
          o.prazo_ordem,
          `${o.quantidade_total} ${o.nome_produto_ordem}`,
          'producao',
          `Ordem de produção: ${o.status_ordem || 'na fila'}.`,
          'ordens_producao'
        ))
      ]
        .filter(Boolean)
        .sort((a, b) => a.ano - b.ano || a.mes - b.mes || a.dia - b.dia);

      return res.json({
        total: data.length,
        data
      });

    } catch (e) {
      return falha(res, e);
    }
  }

  async criar(req, res) {
    let data;

    try {
      data = validar(req.body);
    } catch (e) {
      return res.status(400).json({
        error: e.message
      });
    }

    try {
      const criado = await prisma.evento.create({
        data: {
          ...data,
          id_fabrica: req.idFabrica
        }
      });

      return res.status(201).json(evento(criado));

    } catch (e) {
      return falha(res, e);
    }
  }

  async atualizar(req, res) {
    const id = idValido(req);

    if (!id) {
      return res.status(400).json({
        error: 'Edite pedidos e ordens na página de origem.'
      });
    }

    try {
      const atual = await prisma.evento.findUnique({
        where: {
          id_evento: id,
          id_fabrica: req.idFabrica
        }
      });

      if (!atual) {
        return res.status(404).json({
          error: 'Evento não encontrado.'
        });
      }

      // A entrega vinculada só pode mudar pela tela de pedidos.
      if (atual.id_pedido_origem != null) {
        return res.status(400).json({
          error: 'Edite este evento na página de pedidos.'
        });
      }

      const anterior = evento(atual);

      let data;

      try {
        data = validar({
          titulo: anterior.titulo,
          prazo: diaISO(atual.data_inicio_evento),
          categoria: anterior.categoria,
          descricao: anterior.descricao,
          ...req.body
        });

      } catch (e) {
        return res.status(400).json({
          error: e.message
        });
      }

      // Atualiza somente o evento manual da fábrica autenticada.
      const atualizado = await prisma.$transaction(async tx => {
        const resultado = await tx.evento.updateMany({
          where: {
            id_evento: id,
            id_fabrica: req.idFabrica,
            id_pedido_origem: null
          },
          data
        });

        if (resultado.count === 0) {
          return null;
        }

        return tx.evento.findFirst({
          where: {
            id_evento: id,
            id_fabrica: req.idFabrica,
            id_pedido_origem: null
          }
        });
      });

      if (!atualizado) {
        return res.status(404).json({
          error: 'Evento não encontrado.'
        });
      }

      return res.json(evento(atualizado));

    } catch (e) {
      return falha(res, e);
    }
  }

  async excluir(req, res) {
    const id = idValido(req);

    if (!id) {
      return res.status(400).json({
        error: 'Exclua pedidos e ordens na página de origem.'
      });
    }

    try {
      const atual = await prisma.evento.findUnique({
        where: {
          id_evento: id,
          id_fabrica: req.idFabrica
        }
      });

      if (!atual) {
        return res.status(404).json({
          error: 'Evento não encontrado.'
        });
      }

      if (atual.id_pedido_origem != null) {
        return res.status(400).json({
          error: 'Exclua este evento na página de pedidos.'
        });
      }

      // Exclui somente o evento manual da fábrica autenticada.
      const resultado = await prisma.evento.deleteMany({
        where: {
          id_evento: id,
          id_fabrica: req.idFabrica,
          id_pedido_origem: null
        }
      });

      if (resultado.count === 0) {
        return res.status(404).json({
          error: 'Evento não encontrado.'
        });
      }

      return res.json({
        mensagem: 'Evento excluído.'
      });

    } catch (e) {
      return falha(res, e);
    }
  }
}

module.exports = new CalendarioController();
