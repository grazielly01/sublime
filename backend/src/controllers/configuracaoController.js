const prisma = require('../config/database');
const bcrypt = require('bcryptjs');
const { camposUsuario } = require('../middlewares/autenticacaoMiddleware');

const limitesFabrica = {
  nome_fabrica: 80, razao_social_fabrica: 120, cnpj_fabrica: 18,
  inscricao_estadual_fabrica: 30, inscricao_municipal_fabrica: 30,
  telefone_fabrica: 20, email_fabrica: 120, cep_fabrica: 9, rua_fabrica: 120,
  numero_fabrica: 15, complemento_fabrica: 80, bairro_fabrica: 80,
  cidade_fabrica: 80, estado_fabrica: 2
};
const camposFabrica = { id_fabrica: true, data_fundacao_fabrica: true,
  ...Object.fromEntries(Object.keys(limitesFabrica).map(k => [k, true])) };
function invalido(mensagem) { const e = new Error(mensagem); e.invalido = true; throw e; }
function texto(valor, limite, obrigatorio = false) {
  if (valor != null && typeof valor !== 'string') invalido('Informe um texto válido.');
  const t = (valor || '').trim();
  if (t.length > limite || (obrigatorio && !t)) invalido(`Informe um texto válido de até ${limite} caracteres.`);
  return t || null;
}
function email(valor, limite, obrigatorio = false) {
  const e = texto(valor, limite, obrigatorio);
  if (e && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) invalido('Informe um e-mail válido.');
  return e?.toLowerCase() || null;
}
function data(valor) {
  if (!valor) return null;
  if (typeof valor !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(valor)) invalido('Data inválida.');
  const d = new Date(`${valor}T00:00:00Z`);
  if (!Number.isFinite(d.getTime()) || d.toISOString().slice(0, 10) !== valor) invalido('Data inválida.');
  return d;
}
function falha(res, erro) {
  if (erro.invalido) return res.status(400).json({ error: erro.message });
  if (erro.code === 'P2002') return res.status(409).json({ error: 'Já existe um registro com esses dados.' });
  if (erro.code === 'P2025') return res.status(404).json({ error: 'Registro não encontrado.' });
  console.error('ERRO COMPLETO NAS CONFIGURAÇÕES:', erro);
  return res.status(500).json({ error: 'Não foi possível acessar as configurações.' });
}

async function perfil(req, res) {
  try {
    const b = req.body || {};
    const usuario = await prisma.usuario.update({
      where: { id_usuario: req.usuario.id_usuario, id_fabrica_usuario: req.idFabrica },
      data: { nome_usuario: texto(b.nome_usuario, 60, true), email_usuario: email(b.email_usuario, 100, true), telefone_usuario: texto(b.telefone_usuario, 15, true) },
      select: camposUsuario
    });
    return res.json({ usuario });
  } catch (e) { return falha(res, e); }
}

async function senha(req, res) {
  try {
    const { senha_atual, nova_senha } = req.body || {};
    if (typeof senha_atual !== 'string' || !senha_atual || bcrypt.truncates(senha_atual) || typeof nova_senha !== 'string' || nova_senha.length < 8 || bcrypt.truncates(nova_senha)) invalido('Informe a senha atual e uma nova senha de pelo menos 8 caracteres e até 72 bytes.');
    const where = { id_usuario: req.usuario.id_usuario, id_fabrica_usuario: req.idFabrica };
    const atual = await prisma.usuario.findUnique({ where, select: { senha_usuario: true } });
    if (!atual?.senha_usuario || !(await bcrypt.compare(senha_atual, atual.senha_usuario))) return res.status(400).json({ error: 'Senha atual incorreta.' });
    const hash = await bcrypt.hash(nova_senha, 12);
    const resultado = await prisma.usuario.updateMany({ where: { ...where, senha_usuario: atual.senha_usuario }, data: { senha_usuario: hash } });
    if (!resultado.count) return res.status(409).json({ error: 'A senha foi alterada. Entre novamente.' });
    return res.json({ mensagem: 'Senha alterada.' });
  } catch (e) { return falha(res, e); }
}

async function fabrica(req, res) {
  try {
    const data = await prisma.fabrica.findUniqueOrThrow({ where: { id_fabrica: req.idFabrica }, select: camposFabrica });
    return res.json({ data });
  } catch (e) { return falha(res, e); }
}

// A imagem pertence à fábrica autenticada, nunca ao ID enviado pelo navegador.
function dadosLogo(file) {
  const b = file.buffer;
  if (!Buffer.isBuffer(b) || !b.length || b.length > 5 * 1024 * 1024) invalido('A logo deve ter até 5 MB.');
  let tipo = null;
  if (b.length >= 8 && b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) tipo = 'image/png';
  else if (b.length >= 3 && b[0] === 255 && b[1] === 216 && b[2] === 255) tipo = 'image/jpeg';
  else if (b.length >= 12 && b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP') tipo = 'image/webp';
  if (!tipo || tipo !== file.mimetype) invalido('Envie uma imagem PNG, JPG, JPEG ou WebP válida.');
  return { logo_fabrica: new Uint8Array(b), tipo_logo_fabrica: tipo };
}

async function logoFabrica(req, res) {
  try {
    const f = await prisma.fabrica.findUniqueOrThrow({
      where: { id_fabrica: req.idFabrica },
      select: { logo_fabrica: true, tipo_logo_fabrica: true }
    });
    const tipos = ['image/png', 'image/jpeg', 'image/webp'];
    res.set('Cache-Control', 'private, no-store');
    const logo = f.logo_fabrica && tipos.includes(f.tipo_logo_fabrica)
      ? `data:${f.tipo_logo_fabrica};base64,${Buffer.from(f.logo_fabrica).toString('base64')}`
      : null;
    return res.json({ logo });
  } catch (e) { return falha(res, e); }
}

async function atualizarFabrica(req, res) {
  try {
    const b = req.body || {};
    const campos = {};
    for (const [k, limite] of Object.entries(limitesFabrica)) {
      if (!Object.hasOwn(b, k)) continue;
      campos[k] = k === 'email_fabrica' ? email(b[k], limite) : texto(b[k], limite, k === 'nome_fabrica');
    }
    if (Object.hasOwn(b, 'data_fundacao_fabrica')) campos.data_fundacao_fabrica = data(b.data_fundacao_fabrica);
    if (req.file) Object.assign(campos, dadosLogo(req.file));
    if (!Object.keys(campos).length) invalido('Nenhum campo informado.');
    const registro = await prisma.$transaction(async tx => {
      const f = await tx.fabrica.update({ where: { id_fabrica: req.idFabrica }, data: campos, select: camposFabrica });
      if (Object.hasOwn(campos, 'nome_fabrica')) await tx.usuario.updateMany({ where: { id_fabrica_usuario: req.idFabrica }, data: { nome_fabrica_usuario: f.nome_fabrica } });
      return f;
    });
    return res.json({ data: registro });
  } catch (e) { return falha(res, e); }
}

function formatarFuncionario(f) {
  return { id: f.id_funcionario, nome: f.nome_funcionario || '', cargo: f.cargo_funcionario || '',
    salario: f.salario_funcionario == null ? '' : Number(f.salario_funcionario).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }),
    horario: f.horario_funcionario || '' };
}
function dadosFuncionario(b) {
  const salario = Number(String(b.salario ?? '').replace(/R\$/g, '').replace(/\s/g, '').replace(/\./g, '').replace(',', '.'));
  if (!String(b.salario ?? '').trim() || !Number.isFinite(salario) || salario < 0 || salario > 9999999999.99) invalido('Informe um salário válido.');
  return { nome_funcionario: texto(b.nome, 100, true), cargo_funcionario: texto(b.cargo, 50, true), salario_funcionario: salario, horario_funcionario: texto(b.horario, 60) };
}
async function funcionarios(req, res) {
  try {
    const registros = await prisma.funcionarios.findMany({ where: { id_fabrica: req.idFabrica }, orderBy: { id_funcionario: 'asc' } });
    return res.json({ data: registros.map(formatarFuncionario) });
  } catch (e) { return falha(res, e); }
}
async function criarFuncionario(req, res) {
  try {
    const f = await prisma.funcionarios.create({ data: { ...dadosFuncionario(req.body || {}), id_fabrica: req.idFabrica } });
    return res.status(201).json({ data: formatarFuncionario(f) });
  } catch (e) { return falha(res, e); }
}
async function editarFuncionario(req, res) {
  try {
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id <= 0) invalido('ID inválido.');
    const f = await prisma.funcionarios.update({ where: { id_funcionario: id, id_fabrica: req.idFabrica }, data: dadosFuncionario(req.body || {}) });
    return res.json({ data: formatarFuncionario(f) });
  } catch (e) { return falha(res, e); }
}
module.exports = { perfil, senha, fabrica, logoFabrica, atualizarFabrica, funcionarios, criarFuncionario, editarFuncionario };
