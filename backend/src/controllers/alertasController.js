const prisma = require('../config/database');


// Obtém a data atual no horário de Brasília
function dataAtual() {
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(new Date());

  const ano = partes.find(p => p.type === 'year').value;
  const mes = partes.find(p => p.type === 'month').value;
  const dia = partes.find(p => p.type === 'day').value;

  return `${ano}-${mes}-${dia}`;
}


// Padroniza as datas para AAAA-MM-DD
function formatarData(data) {
  if (!data) return null;

  if (data instanceof Date) {
    return data.toISOString().slice(0, 10);
  }

  const texto = String(data);

  if (/^\d{4}-\d{2}-\d{2}/.test(texto)) {
    return texto.slice(0, 10);
  }

  const partes = texto.match(/^(\d{2})\/(\d{2})\/(\d{4})/);

  if (partes) {
    return `${partes[3]}-${partes[2]}-${partes[1]}`;
  }

  return null;
}


// Calcula quantos dias faltam para determinada data
function calcularDias(data, hoje) {
  const dataFormatada = formatarData(data);

  if (!dataFormatada) return null;

  const dias = (
    Date.parse(dataFormatada) - Date.parse(hoje)
  ) / 86400000;

  return Number.isFinite(dias) ? dias : null;
}


// Formata os valores financeiros
function formatarMoeda(centavos) {
  return (centavos / 100).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL'
  });
}


// GERAÇÃO AUTOMÁTICA DOS ALERTAS
async function gerarAlertas(idFabrica, categoriaFiltro = null) {
  if (!Number.isSafeInteger(idFabrica) || idFabrica <= 0) {
    throw new Error('Fábrica não identificada.');
  }

  const alertas = [];
  const hoje = dataAtual();

  // ALERTAS DE ESTOQUE E VALIDADE
  if (!categoriaFiltro || categoriaFiltro === 'ESTOQUE') {
    const insumos = await prisma.insumos.findMany({
      where: {
        id_fabrica: idFabrica
      }
    });

    insumos.forEach((insumo) => {
      const quantidade = Number(insumo.qtde_em_estoque_insumo || 0);
      const minimo = Number(insumo.qtde_minima_insumo || 0);

      if (quantidade === 0 || quantidade <= minimo) {
        const prioridade = quantidade === 0 ? 'ALTA' : 'MÉDIA';

        alertas.push({
          id: `estoque-${insumo.idInsumo}-${prioridade}`,
          titulo: `${insumo.nome_insumo || 'Insumo'} abaixo do mínimo`,
          descricao: `Apenas ${quantidade} restantes (mínimo ${minimo}).`,
          prioridade,
          categoria: 'ESTOQUE',
          corBarra: quantidade === 0 ? '#d32f2f' : '#fbc02d'
        });
      }

      if (insumo.data_validade_insumo) {
        const dias = calcularDias(insumo.data_validade_insumo, hoje);

        if (dias !== null && dias >= 0 && dias <= 30) {
          const prioridade = dias <= 7 ? 'ALTA' : 'MÉDIA';

          alertas.push({
            id: `validade-${insumo.idInsumo}-${formatarData(insumo.data_validade_insumo)}-${prioridade}`,
            titulo: `Validade próxima - ${insumo.nome_insumo || 'Insumo'}`,
            descricao: `Lote ${insumo.lote_insumo || '-'} vence em ${dias} dia(s).`,
            prioridade,
            categoria: 'ESTOQUE',
            corBarra: dias <= 7 ? '#d32f2f' : '#fbc02d'
          });
        }
      }
    });
  }


  // ALERTAS DE PEDIDOS
  if (!categoriaFiltro || categoriaFiltro === 'PEDIDOS') {
    const pedidos = await prisma.pedido.findMany({
      include: { cliente: true },
      where: {
        id_fabrica: idFabrica,
        status_pedido: { notIn: ['entregue', 'cancelado'] },
        OR: [
          { cliente_pedido: null },
          { cliente: { is: { id_fabrica: idFabrica } } }
        ]
      }
    });

    pedidos.forEach((pedido) => {
      alertas.push({
        id: `pedido-${pedido.id_pedido}-${pedido.status_pedido}`,
        titulo: `Pedido #${pedido.id_pedido} em aberto`,
        descricao: `${pedido.cliente?.nome_cliente || 'Cliente não informado'}: ${pedido.nome_produto_pedido || 'Pedido cadastrado'}.`,
        prioridade: pedido.status_pedido === 'aguardando' ? 'MÉDIA' : 'BAIXA',
        categoria: 'PEDIDOS',
        corBarra: pedido.status_pedido === 'aguardando' ? '#fbc02d' : '#616161'
      });
    });
  }


  // ALERTAS DE PRODUÇÃO
  if (!categoriaFiltro || categoriaFiltro === 'PRODUCAO') {
    const ordens = await prisma.ordens_producao.findMany({
      where: {
        id_fabrica: idFabrica
      }
    });

    ordens.forEach((ordem) => {
      const status = String(ordem.status_ordem || '').toLowerCase();
      const cliente = ordem.nome_cliente_ordem || 'Cliente não informado';

      // Ordem cancelada
      if (status === 'cancelada') {
        alertas.push({
          id: `producao-cancelada-${ordem.id_ordem}`,
          titulo: `Ordem #${ordem.id_ordem} cancelada`,
          descricao: `A ordem de produção de ${cliente} foi cancelada.`,
          prioridade: 'BAIXA',
          categoria: 'PRODUCAO',
          corBarra: '#616161'
        });
      }

      // Ordem com 7 ou mais produtos diferentes para produzir
      let itens = ordem.itens_ordem;

      if (typeof itens === 'string') {
        try {
          itens = JSON.parse(itens);
        } catch {
          itens = null;
        }
      }

      if (!Array.isArray(itens) || itens.length === 0) {
        itens = [{ nome: ordem.nome_produto_ordem }];
      }

      const produtos = new Set(
        itens
          .map(item => String(item?.nome || '').trim().toLowerCase())
          .filter(Boolean)
      ).size;

      if (
        produtos >= 7 &&
        ['na_fila', 'em_andamento'].includes(status)
      ) {
        alertas.push({
          id: `producao-produtos-${ordem.id_ordem}`,
          titulo: `Ordem #${ordem.id_ordem} com muitos produtos`,
          descricao: `A ordem de ${cliente} possui ${produtos} produtos diferentes para produzir.`,
          prioridade: 'MÉDIA',
          categoria: 'PRODUCAO',
          corBarra: '#fbc02d'
        });
      }

      // Ordem com entrega prevista para daqui a 3 dias
      const diasEntrega = calcularDias(ordem.prazo_ordem, hoje);

      if (
        diasEntrega === 3 &&
        ['na_fila', 'em_andamento', 'concluida'].includes(status)
      ) {
        alertas.push({
          id: `producao-prazo-${ordem.id_ordem}-${formatarData(ordem.prazo_ordem)}`,
          titulo: `Entrega próxima - Ordem #${ordem.id_ordem}`,
          descricao: `A ordem de ${cliente} deverá ser entregue em 3 dias.`,
          prioridade: 'MÉDIA',
          categoria: 'PRODUCAO',
          corBarra: '#fbc02d'
        });
      }
    });
  }


  // ALERTAS FINANCEIROS
  if (!categoriaFiltro || categoriaFiltro === 'FINANCEIRO') {
    const mesAtual = hoje.slice(0, 7);

    const inicio = new Date(`${mesAtual}-01T00:00:00.000Z`);
    const fim = new Date(inicio);

    fim.setUTCMonth(fim.getUTCMonth() + 1);

    const [entradas, saidas] = await Promise.all([
      prisma.entradas.aggregate({
        where: {
          id_fabrica: idFabrica,
          data_entrada: {
            gte: inicio,
            lt: fim
          }
        },
        _sum: {
          valor_entrada: true
        }
      }),

      prisma.saidas.aggregate({
        where: {
          id_fabrica: idFabrica,
          data_saida: {
            gte: inicio,
            lt: fim
          }
        },
        _sum: {
          valor_saida: true
        }
      })
    ]);

    const totalEntradas = Math.round(
      Number(entradas._sum.valor_entrada || 0) * 100
    );

    const totalSaidas = Math.round(
      Number(saidas._sum.valor_saida || 0) * 100
    );

    // Saldo negativo no mês
    if (totalSaidas > totalEntradas) {
      alertas.push({
        id: `financeiro-saldo-negativo-${mesAtual}`,
        titulo: 'Saldo financeiro negativo',
        descricao: `As saídas deste mês ultrapassaram as entradas em ${formatarMoeda(totalSaidas - totalEntradas)}.`,
        prioridade: 'ALTA',
        categoria: 'FINANCEIRO',
        corBarra: '#d32f2f'
      });
    }

    // Saídas atingiram pelo menos 80% das entradas
    else if (
      totalEntradas > 0 &&
      totalSaidas * 100 >= totalEntradas * 80
    ) {
      const percentual = (
        totalSaidas / totalEntradas * 100
      ).toFixed(1).replace('.', ',');

      alertas.push({
        id: `financeiro-despesas-elevadas-${mesAtual}`,
        titulo: 'Despesas elevadas',
        descricao: `As saídas deste mês já correspondem a ${percentual}% das entradas.`,
        prioridade: 'MÉDIA',
        categoria: 'FINANCEIRO',
        corBarra: '#fbc02d'
      });
    }
  }

  return alertas;
}


class AlertasController {
  // GET /alertas - Lista alertas com suporte a filtro ?categoria=ESTOQUE
  async listar(req, res) {
    try {
      const { categoria } = req.query;

      const categoriaFiltro = categoria && categoria.toUpperCase() !== 'TODOS'
        ? categoria.toUpperCase()
        : null;

      const alertas = await gerarAlertas(
        req.idFabrica,
        categoriaFiltro
      );

      // Busca os alertas que já foram dispensados pela fábrica.
      const dispensados = await prisma.$queryRaw`
        SELECT id_alerta
        FROM alertas_dispensados
        WHERE id_fabrica = ${req.idFabrica}
      `;

      const idsDispensados = new Set(
        dispensados.map(alerta => String(alerta.id_alerta))
      );

      const resultado = alertas.filter(alerta =>
        !idsDispensados.has(String(alerta.id)) &&
        (!categoriaFiltro || alerta.categoria === categoriaFiltro)
      );

      return res.json({
        total: resultado.length,
        data: resultado
      });

    } catch (error) {
      console.error('Erro ao listar alertas:', error);

      return res.status(500).json({
        error: 'Erro ao carregar alertas do banco de dados.'
      });
    }
  }

  // DELETE /alertas/:id - Dispensa/Remove um alerta da lista
  async dispensar(req, res) {
    try {
      const id = String(req.params.id || '');

      const categorias = {
        estoque: 'ESTOQUE',
        validade: 'ESTOQUE',
        pedido: 'PEDIDOS',
        producao: 'PRODUCAO',
        financeiro: 'FINANCEIRO'
      };

      const categoria = categorias[id.split('-')[0]];

      if (!id || id.length > 191 || !categoria) {
        return res.status(400).json({
          error: 'Identificação de alerta inválida.'
        });
      }

      const alertas = await gerarAlertas(
        req.idFabrica,
        categoria
      );

      // Caso a condição já não exista, o alerta não precisa mais ser exibido
      const existe = alertas.some(alerta => String(alerta.id) === id);

      if (!existe) {
        return res.status(204).send();
      }

      await prisma.$executeRaw`
        INSERT INTO alertas_dispensados (id_fabrica, id_alerta)
        VALUES (${req.idFabrica}, ${id})
        ON DUPLICATE KEY UPDATE id_alerta = id_alerta
      `;

      return res.json({
        mensagem: 'Alerta dispensado com sucesso.'
      });

    } catch (error) {
      console.error('Erro ao dispensar alerta:', error);

      return res.status(500).json({
        error: 'Não foi possível dispensar o alerta.'
      });
    }
  }
}

module.exports = new AlertasController();