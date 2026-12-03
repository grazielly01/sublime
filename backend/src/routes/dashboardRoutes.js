const { Router } = require('express');
const DashboardController = require('../controllers/dashboardController');
const { obterResumoKpis } = require('../controllers/visaoGeralController');
const { autenticar } = require('../middlewares/autenticacaoMiddleware');

const routes = Router();

routes.use(autenticar);

routes.get('/', DashboardController.obterVisaoGeral);
routes.get('/resumo', obterResumoKpis);
routes.put('/metas', DashboardController.atualizarMetas);

module.exports = routes;