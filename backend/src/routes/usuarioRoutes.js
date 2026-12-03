const { Router } = require('express');
const usuarioController = require('../controllers/usuarioController');
const senhaAut = require('../senhas/senhaAut');
const multer = require('multer');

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

// Rota para listar os usuários da mesma fábrica
routes.get('/', senhaAut, usuarioController.listar);

// Rota para buscar o perfil do usuário autenticado
routes.get('/perfil', senhaAut, usuarioController.perfil);

routes.get('/perfil/foto', senhaAut, usuarioController.buscarFoto);
routes.put('/perfil/foto', senhaAut, receberFoto, usuarioController.salvarFoto);
routes.delete('/perfil/foto', senhaAut, usuarioController.excluirFoto);

module.exports = routes;