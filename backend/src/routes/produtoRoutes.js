const { Router } = require('express');
const produtoController = require('../controllers/produtoController');
const router = Router();
router.get('/', produtoController.listar);
router.get('/:id', produtoController.buscar);
router.post('/', produtoController.criar);
router.put('/:id', produtoController.atualizar);
router.delete('/:id', produtoController.excluir);
module.exports = router;
