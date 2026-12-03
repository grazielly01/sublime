const { Router } = require('express');
const { obterResumoKpis } = require('../controllers/visaoGeralController');
const { autenticar } = require('../middlewares/autenticacaoMiddleware');

const router = Router();

router.use(autenticar);

// Rota que fornece os números dos cards da Visão Geral
router.get('/resumo', obterResumoKpis);

module.exports = router;
