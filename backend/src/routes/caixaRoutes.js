const { Router } = require('express');
const caixaController = require('../controllers/caixaController');
const { autenticar } = require('../middlewares/autenticacaoMiddleware');

const router = Router();

router.use(autenticar);

router.get('/', caixaController.getAll);

router.get('/listar', caixaController.getAll);
router.get('/:id', caixaController.getById);

router.post('/', caixaController.create);
router.delete('/:id', caixaController.delete);

module.exports = router;
