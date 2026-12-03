const { Router } = require('express');
const estoqueController = require('../controllers/estoqueController');
const { autenticar } = require('../middlewares/autenticacaoMiddleware');

const router = Router();

router.use(autenticar);

// Listar
router.get('/', estoqueController.listar);

// Cadastrar
router.post('/', estoqueController.criar);

// Editar
router.put('/:id', estoqueController.atualizar);

// Excluir
router.delete('/:id', estoqueController.excluir);

module.exports = router;