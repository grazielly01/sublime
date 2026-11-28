const { Router } = require('express');
const pedidoController = require('../controllers/pedidoController');
const router = Router();
router.get('/', pedidoController.listar);
router.post('/', pedidoController.criar);
router.patch('/:id/status', pedidoController.atualizarStatus);
router.put('/:id', pedidoController.atualizar);
router.delete('/:id', pedidoController.excluir);
module.exports = router;
