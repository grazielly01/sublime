const express = require('express');
const router = express.Router();

const authController = require('../controllers/authController');

const {
  autenticar
} = require('../middlewares/autenticacaoMiddleware');

//rotas públicas
router.post('/cadastro', authController.cadastrar);
router.post('/login', authController.login);

//rota protegida
router.get('/me', autenticar, authController.usuarioAutenticado);

module.exports = router;