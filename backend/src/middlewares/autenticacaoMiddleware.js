const jwt = require('jsonwebtoken');
const prisma = require('../config/database');

const segredo = process.env.JWT_SECRET;

if (!segredo || Buffer.byteLength(segredo, 'utf8') < 32) {
  throw new Error('JWT_SECRET não configurado corretamente no arquivo .env');
}

// Define quais informações do usuário podem ser retornadas.
// Senhas e hashes nunca são incluídos.
const camposUsuario = {
  id_usuario: true,
  nome_usuario: true,
  telefone_usuario: true,
  plano_usuario: true,
  email_usuario: true,
  nome_fabrica_usuario: true,
  cargo_usuario: true,
  id_fabrica_usuario: true,

  fabrica: {
    select: {
      id_fabrica: true,
      nome_fabrica: true
    }
  }
};

// Gera o token de autenticação.
function gerarToken(idUsuario) {
  return jwt.sign(
    {},
    segredo,
    {
      subject: String(idUsuario),
      algorithm: 'HS256',
      issuer: 'sublime-web',
      expiresIn: '8h'
    }
  );
}

// Verifica se o usuário está autenticado.
async function autenticar(req, res, next) {
  const authorization = req.headers.authorization;

  if (!authorization) {
    return res.status(401).json({
      error: 'Usuário não autenticado.'
    });
  }

  const resultado = authorization.match(/^Bearer\s+(\S+)$/i);

  if (!resultado) {
    return res.status(401).json({
      error: 'Token de autenticação inválido.'
    });
  }

  const token = resultado[1];

  let dadosToken;

  try {
    dadosToken = jwt.verify(token, segredo, {
      algorithms: ['HS256'],
      issuer: 'sublime-web'
    });
  } catch (erro) {
    return res.status(401).json({
      error: 'Token inválido ou expirado. Faça login novamente.'
    });
  }

  const idUsuario = Number(dadosToken.sub);

  if (!Number.isSafeInteger(idUsuario) || idUsuario <= 0) {
    return res.status(401).json({
      error: 'Usuário inválido.'
    });
  }

  try {
    const usuario = await prisma.usuario.findUnique({
      where: {
        id_usuario: idUsuario
      },
      select: camposUsuario
    });

    if (!usuario) {
      return res.status(401).json({
        error: 'Usuário não encontrado.'
      });
    }

    if (!usuario.id_fabrica_usuario || !usuario.fabrica) {
      return res.status(403).json({
        error: 'O usuário não está vinculado a uma fábrica.'
      });
    }

    // Disponibiliza o usuário autenticado aos controllers.
    req.usuario = usuario;

    // Disponibiliza o ID autorizado da fábrica.
    req.idFabrica = usuario.id_fabrica_usuario;

    next();

  } catch (erro) {
    console.error('Erro na autenticação:', erro);

    return res.status(500).json({
      error: 'Erro interno ao autenticar o usuário.'
    });
  }
}

module.exports = {
  autenticar,
  gerarToken,
  camposUsuario
};