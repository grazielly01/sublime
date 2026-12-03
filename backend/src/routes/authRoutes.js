const express = require('express');
const router = express.Router();

const authController = require('../controllers/authController');
const configuracao = require('../controllers/configuracaoController');

const {
  autenticar
} = require('../middlewares/autenticacaoMiddleware');

//rotas públicas
router.post('/cadastro', authController.cadastrar);
router.post('/login', authController.login);

//rota protegida
router.get('/me', autenticar, authController.usuarioAutenticado);

router.put('/perfil', autenticar, configuracao.perfil);
router.put('/senha', autenticar, configuracao.senha);
router.get('/fabrica', autenticar, configuracao.fabrica);
router.put('/fabrica', autenticar, configuracao.atualizarFabrica);
router.get('/funcionarios', autenticar, configuracao.funcionarios);
router.post('/funcionarios', autenticar, configuracao.criarFuncionario);
router.put('/funcionarios/:id', autenticar, configuracao.editarFuncionario);

module.exports = router;