// Integra o resultado financeiro do pedido ao caixa, usando os preços históricos.
const LIMITE = 999999999999n;

function centavos(valor) {
    if (valor == null || !/^\d+(\.\d{1,2})?$/.test(String(valor))) return null;

    const [inteiro, fracao = ''] = String(valor).split('.');

    return BigInt(inteiro) * 100n + BigInt(fracao.padEnd(2, '0'));
}

function decimal(valor) {
    return `${valor / 100n}.${String(valor % 100n).padStart(2, '0')}`;
}

function erroDados(mensagem) {
    const erro = new Error(mensagem);
    erro.dadosInvalidos = true;
    throw erro;
}

function hojeBrasil() {
    const partes = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'America/Sao_Paulo',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
    }).formatToParts(new Date());

    const p = Object.fromEntries(partes.map(i => [i.type, i.value]));

    // Meio-dia evita a mudança de dia ao converter o campo DATE.
    return new Date(`${p.year}-${p.month}-${p.day}T12:00:00Z`);
}

// Recebe a mesma transação usada pelo controller de pedidos.
// Se o lançamento falhar, a alteração do pedido também é desfeita.
async function sincronizarCaixaPedido(tx, pedido) {
    const idFabrica = pedido.id_fabrica;

    if (!Number.isSafeInteger(idFabrica) || idFabrica <= 0) {
        erroDados('A fábrica do pedido não foi identificada.');
    }

    const where = {
        id_pedido_origem: pedido.id_pedido,
        id_fabrica: idFabrica
    };

    if (pedido.status_pedido !== 'entregue') {
        await tx.entradas.deleteMany({ where });
        await tx.saidas.deleteMany({ where });
        return;
    }

    const itens = pedido.pedido_item || [];
    const venda = centavos(pedido.vlr_total_pedido);

    if (!itens.length || venda === null) {
        erroDados('Este pedido não tem valores históricos suficientes. Confira os produtos antes de marcar como entregue.');
    }

    let custo = 0n;

    for (const item of itens) {
        const unitario = centavos(item.custo_unitario_item);

        if (unitario === null || !Number.isSafeInteger(item.quantidade_item) || item.quantidade_item < 1) {
            erroDados('Há um item sem custo ou quantidade válida. Confira os produtos do pedido.');
        }

        custo += unitario * BigInt(item.quantidade_item);
    }

    const lucro = venda - custo;
    const valor = lucro < 0n ? -lucro : lucro;

    if (valor > LIMITE) erroDados('Resultado financeiro acima do limite do banco.');

    if (lucro === 0n) {
        await tx.entradas.deleteMany({ where });
        await tx.saidas.deleteMany({ where });
        return;
    }

    // Preserva a data original do lançamento quando o pedido entregue é editado.
    const entrada = await tx.entradas.findUnique({
        where,
        select: { data_entrada: true }
    });

    const saida = await tx.saidas.findUnique({
        where,
        select: { data_saida: true }
    });

    const data = entrada?.data_entrada || saida?.data_saida || hojeBrasil();

    const cliente = pedido.cliente?.nome_cliente || 'Cliente não informado';

    const titulo = `${lucro > 0n ? 'Lucro' : 'Prejuízo'} pedido #${pedido.id_pedido} - ${cliente}`.slice(0, 100);

    const obs = `Pedido #${pedido.id_pedido} entregue. Resultado da venda menos o custo dos produtos.`;

    // Nunca deixa um mesmo pedido com entrada e saída ao mesmo tempo.
    if (lucro > 0n) {
        await tx.saidas.deleteMany({ where });

        const campos = {
            nome_entrada: titulo,
            categoria_entrada: 'Lucro de pedido',
            valor_entrada: decimal(valor),
            obs_entrada: obs
        };

        await tx.entradas.upsert({
            where,
            create: {
                ...where,
                ...campos,
                data_entrada: data
            },
            update: campos
        });

    } else {
        await tx.entradas.deleteMany({ where });

        const campos = {
            nome_saida: titulo,
            categoria_saida: 'Prejuízo de pedido',
            tipo_saida: 'variavel',
            valor_saida: decimal(valor),
            obs_saida: obs
        };

        await tx.saidas.upsert({
            where,
            create: {
                ...where,
                ...campos,
                data_saida: data
            },
            update: campos
        });
    }
}

module.exports = { sincronizarCaixaPedido };