const { Router } = require('express');
const producaoController = require('../controllers/producaoController');
const { autenticar } = require('../middlewares/autenticacaoMiddleware');

const router = Router();

router.use(autenticar);

router.get('/', producaoController.index);
router.post('/', producaoController.criar);
router.patch('/:id/status', producaoController.atualizarStatus);
router.put('/:id', producaoController.atualizar);
router.delete('/:id', producaoController.excluir);

module.exports = router;