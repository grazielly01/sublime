const express = require('express');
const { Router } = express;
const usuarioController = require('../controllers/usuarioController');
const { autenticar } = require('../middlewares/autenticacaoMiddleware');

const routes = Router();

const tiposFoto = [
  'image/jpeg',
  'image/png',
  'image/webp'
];

const lerFoto = express.raw({
  type: tiposFoto,
  limit: 5 * 1024 * 1024,
  inflate: false
});

function receberFoto(req, res, next) {
  const tipo = req.is(tiposFoto);

  if (!tipo) {
    return res.status(415).json({
      error: 'Selecione uma imagem JPG, JPEG, PNG ou WEBP.'
    });
  }

  lerFoto(req, res, (erro) => {
    if (erro) {
      return res.status(erro.status === 413 ? 413 : 400).json({
        error: erro.status === 413
          ? 'A foto deve ter até 5 MB.'
          : 'Não foi possível receber a foto.'
      });
    }

    if (!Buffer.isBuffer(req.body) || !req.body.length) {
      return res.status(400).json({
        error: 'Nenhuma foto foi recebida.'
      });
    }

    req.file = {
      buffer: req.body,
      mimetype: tipo
    };

    req.body = {};

    next();
  });
}

// ROTAS PÚBLICAS

routes.post('/login', usuarioController.login);
routes.post('/', usuarioController.criar);

// ROTAS PROTEGIDAS

routes.get('/', autenticar, usuarioController.listar);

routes.get('/perfil', autenticar, usuarioController.perfil);

routes.get('/perfil/foto', autenticar, usuarioController.buscarFoto);

routes.put(
  '/perfil/foto',
  autenticar,
  receberFoto,
  usuarioController.salvarFoto
);

routes.delete(
  '/perfil/foto',
  autenticar,
  usuarioController.excluirFoto
);

module.exports = routes;