const { Router } = require('express');
const caixaController = require('../controllers/caixaController');
const caixaManualController = require('../controllers/caixaManualController');
const { autenticar } = require('../middlewares/autenticacaoMiddleware');

const router = Router();
router.use(autenticar);

router.get('/', caixaController.getAll);
router.get('/listar', caixaController.getAll);
router.get('/:id', caixaController.getById);
router.post('/', caixaManualController.criar);
router.put('/:id', caixaManualController.atualizar);
router.delete('/:id', caixaController.delete);

module.exports = router;
