const prisma = require('../config/database');

// Entrada/saída manual: o ID da fábrica vem exclusivamente do middleware.
function invalido(mensagem) { const e = new Error(mensagem); e.invalido = true; throw e; }
function texto(valor, limite, obrigatorio = false) {
  if (valor != null && typeof valor !== 'string') invalido('Campo de texto inválido.');
  const t = (valor || '').trim();
  if ((obrigatorio && !t) || t.length > limite) invalido(`Confira os campos de texto (limite de ${limite} caracteres).`);
  return t || null;
}
function dados(b) {
  const { description, amount, type, category, date } = b;
  const nome = texto(description, 100, true);
  const valor = Number(amount);
  if (amount == null || !Number.isFinite(valor) || valor <= 0 || valor > 9999999999.99 || Math.abs(valor * 100 - Math.round(valor * 100)) > 0.0001) invalido('Informe um valor válido maior que zero, com até duas casas decimais.');
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) invalido('Data da transação inválida.');
  const dia = new Date(`${date}T00:00:00Z`);
  if (!Number.isFinite(dia.getTime()) || dia.toISOString().slice(0,10) !== date) invalido('Data da transação inválida.');
  const observacao = texto(b.observacoes ?? b.observation, 255);
  const categoria = texto(b.categoriaVisual ?? (type === 'INCOME' ? category : null), 60);
  if (type === 'INCOME') return { fonte: 'entradas', campos: { nome_entrada: nome, valor_entrada: valor, data_entrada: dia, categoria_entrada: categoria, obs_entrada: observacao } };
  if (type === 'EXPENSE') {
    if (!['FIXED', 'VARIABLE'].includes(category)) invalido('Informe uma categoria válida.');
    return { fonte: 'saidas', campos: { nome_saida: nome, valor_saida: valor, data_saida: dia, categoria_saida: categoria, tipo_saida: category === 'FIXED' ? 'fixa' : 'variavel', obs_saida: observacao } };
  }
  invalido('Tipo de transação inválido.');
}
function formatar(item, fonte) {
  const entrada = fonte === 'entradas';
  const s = entrada ? 'entrada' : 'saida';
  const id = item[`id_${s}`];
  return { id: `${s}-${id}`, numericId: id, source: fonte, description: item[`nome_${s}`], amount: Number(item[`valor_${s}`] || 0), type: entrada ? 'INCOME' : 'EXPENSE', category: entrada ? null : item.tipo_saida === 'fixa' ? 'FIXED' : 'VARIABLE', date: item[`data_${s}`]?.toISOString().slice(0,10) || null, observation: item[`obs_${s}`], comprovante: item[`comprovante_${s}`], pedidoId: item.id_pedido_origem, automatico: item.id_pedido_origem != null, categoriaVisual: item[`categoria_${s}`] };
}
function falha(res, e) {
  if (e.invalido) return res.status(400).json({ error: e.message });
  if (e.code === 'P2025') return res.status(404).json({ error: 'Transação não encontrada.' });
  console.error('Caixa manual:', e.code || e.name);
  return res.status(500).json({ error: 'Erro ao salvar a transação.' });
}
async function criar(req, res) {
  try {
    const { fonte, campos } = dados(req.body || {});
    const item = await prisma[fonte].create({ data: { ...campos, id_fabrica: req.idFabrica } });
    return res.status(201).json({ message: 'Transação registrada com sucesso!', transaction: formatar(item, fonte) });
  } catch (e) { return falha(res, e); }
}
async function atualizar(req, res) {
  try {
    const m = /^(entrada|saida)-(\d+)$/.exec(String(req.params.id));
    if (!m || !Number.isSafeInteger(Number(m[2])) || Number(m[2]) <= 0) invalido('ID inválido.');
    const { fonte, campos } = dados(req.body || {});
    if ((m[1] === 'entrada') !== (fonte === 'entradas')) invalido('Não é possível alterar o tipo da transação.');
    const where = { [`id_${m[1]}`]: Number(m[2]), id_fabrica: req.idFabrica };
    const atual = await prisma[fonte].findUnique({ where, select: { id_pedido_origem: true } });
    if (!atual) return res.status(404).json({ error: 'Transação não encontrada.' });
    if (atual.id_pedido_origem != null) return res.status(409).json({ error: 'Altere este lançamento na página de Pedidos.' });
    const item = await prisma[fonte].update({ where: { ...where, id_pedido_origem: null }, data: campos });
    return res.json({ message: 'Transação atualizada com sucesso!', transaction: formatar(item, fonte) });
  } catch (e) { return falha(res, e); }
}
module.exports = { criar, atualizar };
