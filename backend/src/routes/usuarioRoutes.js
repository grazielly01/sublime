const { Router } = require('express');
const usuarioController = require('../controllers/usuarioController');
const senhaAut = require('../senhas/senhaAut');
const multer = require('multer');
const jwt = require('jsonwebtoken');

const routes = Router();

const uploadFoto = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 1,
    fields: 0
  },
  fileFilter: (req, file, cb) => {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)) {
      return cb(new Error('Selecione uma imagem JPG, JPEG, PNG ou WEBP.'));
    }

    cb(null, true);
  }
}).single('foto');

function autenticarPerfil(req, res, next) {
  const authorization = req.headers.authorization || '';

  if (!authorization) {
    const id = Number(process.env.PROFILE_DEMO_USER_ID);
    const endereco = req.socket.remoteAddress;
    const local = ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(endereco);
    const origem = req.headers.origin;
    const origemLocal = !origem || ['http://localhost:5173', 'http://127.0.0.1:5173'].includes(origem);

    if (
      process.env.NODE_ENV === 'development' &&
      !process.env.RAILWAY_ENVIRONMENT &&
      !process.env.RAILWAY_PROJECT_ID &&
      local &&
      origemLocal &&
      Number.isSafeInteger(id) &&
      id > 0
    ) {
      req.usuario = { id };
      return next();
    }

    return res.status(401).json({ error: 'Usuário não autenticado.' });
  }

  const segredo = process.env.JWT_SECRET;

  if (!segredo || segredo.length < 32) {
    return res.status(500).json({ error: 'JWT_SECRET não configurado corretamente.' });
  }

  const partes = authorization.split(' ');

  if (partes.length !== 2 || partes[0].toLowerCase() !== 'bearer' || !partes[1]) {
    return res.status(401).json({ error: 'Usuário não autenticado.' });
  }

  try {
    const dados = jwt.verify(partes[1], segredo, {
      algorithms: ['HS256']
    });

    const id = Number(dados.id);

    if (!Number.isSafeInteger(id) || id <= 0) {
      return res.status(401).json({ error: 'Usuário inválido.' });
    }

    req.usuario = { id, email: dados.email };

    return next();
  } catch {
    return res.status(401).json({ error: 'Sessão inválida ou expirada.' });
  }
}

function receberFoto(req, res, next) {
  uploadFoto(req, res, (erro) => {
    if (erro) {
      return res.status(erro.code === 'LIMIT_FILE_SIZE' ? 413 : 400).json({
        error: erro.code === 'LIMIT_FILE_SIZE'
          ? 'A foto deve ter até 5 MB.'
          : erro.message
      });
    }

    next();
  });
}

// ROTAS PÚBLICAS (Não exigem autenticação)

// Rota para fazer login (retorna o token JWT)
routes.post('/login', usuarioController.login);

// Rota para criar/cadastrar um novo usuário
routes.post('/', usuarioController.criar);

// ROTAS PROTEGIDAS (Exigem autenticação)

// Rota para listar todos os usuários cadastrados
routes.get('/', senhaAut, usuarioController.listar);

// Rota para buscar o perfil do usuário autenticado
routes.get('/perfil', autenticarPerfil, usuarioController.perfil);

routes.get('/perfil/foto', autenticarPerfil, usuarioController.buscarFoto);
routes.put('/perfil/foto', autenticarPerfil, receberFoto, usuarioController.salvarFoto);
routes.delete('/perfil/foto', autenticarPerfil, usuarioController.excluirFoto);

module.exports = routes;