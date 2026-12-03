// Cria ou atualiza o evento de entrega de um pedido.
async function sincronizarEntrega(tx, pedido) {
    const id = pedido.id_pedido;
    const idFabrica = pedido.id_fabrica;

    if (!Number.isSafeInteger(idFabrica) || idFabrica <= 0) {
        throw new Error('A fábrica do pedido não foi identificada.');
    }

    const prazo = pedido.prazo_pedido || pedido.data_entrega_pedido;

    const where = {
        id_pedido_origem: id,
        id_fabrica: idFabrica
    };

    // Pedidos cancelados ou sem prazo não aparecem no calendário.
    if (!prazo || pedido.status_pedido === 'cancelado') {
        await tx.evento.deleteMany({ where });
        return;
    }

    // Mantém o dia correto da entrega, sem alterações de fuso horário.
    const dia = prazo.toISOString().slice(0, 10);
    const inicio = new Date(`${dia}T00:00:00Z`);

    const horario = pedido.prazo_pedido;

    const data = horario && horario.toISOString().slice(0, 10) === dia
        ? horario
        : inicio;

    // Pega os produtos e as quantidades registrados no pedido.
    const itens = pedido.pedido_item || [];

    const descricao = itens.length
        ? itens.map(item =>
            `${item.quantidade_item} x ${item.nome_produto_item}`
        ).join('; ')
        : [
            pedido.qtde_produto_pedido,
            pedido.nome_produto_pedido
        ].filter(valor => valor != null && valor !== '').join(' ')
        || pedido.descricao_pedido
        || 'Produtos não informados';

    // Informações que vão aparecer no calendário.
    const campos = {
        titulo_evento: `Pedido de ${pedido.cliente?.nome_cliente || 'cliente não informado'}`,
        categoria_evento: 'entrega',
        data_inicio_evento: data,
        data_fim_evento: data,
        descricao_evento: descricao
    };

    // Se o evento ainda não existe, cria.
    // Se já existe, atualiza sem duplicar.
    await tx.evento.upsert({
        where,
        create: {
            ...campos,
            id_pedido_origem: id,
            id_fabrica: idFabrica
        },
        update: campos
    });
}

module.exports = { sincronizarEntrega };