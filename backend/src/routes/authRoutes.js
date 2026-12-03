const express = require('express');
const multer = require('multer');
const router = express.Router();

const authController = require('../controllers/authController');
const configuracao = require('../controllers/configuracaoController');

const {
  autenticar
} = require('../middlewares/autenticacaoMiddleware');

const uploadLogo = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 1,
    fields: 1,
    fieldSize: 16 * 1024,
    parts: 3
  },
  fileFilter: (req, file, cb) => {
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.mimetype)) {
      return cb(new Error('Envie uma imagem PNG, JPG, JPEG ou WebP.'));
    }

    cb(null, true);
  }
}).single('logo');

function receberLogo(req, res, next) {
  const contentType = req.headers['content-type'] || '';

  if (!contentType.toLowerCase().startsWith('multipart/form-data')) {
    return next();
  }

  uploadLogo(req, res, erro => {
    if (erro) {
      return res.status(
        erro.code === 'LIMIT_FILE_SIZE' ? 413 : 400
      ).json({
        error: erro.code === 'LIMIT_FILE_SIZE'
          ? 'A logo deve ter até 5 MB.'
          : erro.message
      });
    }

    try {
      const dados = JSON.parse(req.body.dados || '{}');

      if (!dados || typeof dados !== 'object' || Array.isArray(dados)) {
        throw new Error();
      }

      req.body = dados;

      if (!req.file && !Object.keys(dados).length) {
        return res.status(400).json({
          error: 'Nenhuma imagem ou dado cadastral recebido.'
        });
      }

    } catch {
      return res.status(400).json({
        error: 'Dados cadastrais inválidos.'
      });
    }

    next();
  });
}

// Recebe a imagem diretamente, sem FormData ou Multer nesta rota.
const tiposLogo = ['image/png', 'image/jpeg', 'image/webp'];
const lerLogo = express.raw({ type: tiposLogo, limit: 5 * 1024 * 1024, inflate: false });

function receberLogoDireta(req, res, next) {
  const tipo = req.is(tiposLogo);

  if (!tipo) {
    return res.status(415).json({ error: 'Envie uma imagem PNG, JPG, JPEG ou WebP.' });
  }

  lerLogo(req, res, erro => {
    if (erro) {
      return res.status(erro.status === 413 ? 413 : 400).json({
        error: erro.status === 413
          ? 'A logo deve ter até 5 MB.'
          : 'Não foi possível receber os bytes da logo.'
      });
    }

    if (!Buffer.isBuffer(req.body) || !req.body.length) {
      return res.status(400).json({ error: 'Nenhum arquivo de logo recebido.' });
    }

    // Reutiliza a validação de assinatura e a gravação já existentes.
    req.file = { buffer: req.body, mimetype: tipo };
    req.body = {};
    next();
  });
}

// Rotas públicas
router.post('/cadastro', authController.cadastrar);
router.post('/login', authController.login);

// Rotas protegidas
router.get('/me', autenticar, authController.usuarioAutenticado);

router.put('/perfil', autenticar, configuracao.perfil);
router.put('/senha', autenticar, configuracao.senha);

router.get('/fabrica', autenticar, configuracao.fabrica);
router.get('/fabrica/logo', autenticar, configuracao.logoFabrica);
router.put('/fabrica/logo', autenticar, receberLogoDireta, configuracao.atualizarFabrica);

router.put(
  '/fabrica',
  autenticar,
  receberLogo,
  configuracao.atualizarFabrica
);

router.get('/funcionarios', autenticar, configuracao.funcionarios);
router.post('/funcionarios', autenticar, configuracao.criarFuncionario);
router.put('/funcionarios/:id', autenticar, configuracao.editarFuncionario);

module.exports = router;