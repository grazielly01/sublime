const { Router } = require('express');
const multer = require('multer');
const pedidoController = require('../controllers/pedidoController');
const { autenticar } = require('../middlewares/autenticacaoMiddleware');

const router = Router();

router.use(autenticar);

// O arquivo fica na memória só durante o cadastro; depois é gravado no MySQL.
const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 10 * 1024 * 1024, files: 1, fields: 1, fieldSize: 128 * 1024, parts: 3 },
    fileFilter: (req, file, cb) => {
        if (!['application/pdf', 'image/png', 'image/jpeg', 'image/webp'].includes(file.mimetype)) {
            return cb(new Error('Envie um comprovante PDF, JPG, JPEG, PNG ou WebP.'));
        }
        cb(null, true);
    }
}).single('comprovante');

// Sem comprovante, o cadastro continua aceitando JSON normalmente.
function receberPedido(req, res, next) {
    if (!req.is('multipart/form-data')) return next();
    upload(req, res, (erro) => {
        if (erro) return res.status(erro.code === 'LIMIT_FILE_SIZE' ? 413 : 400).json({
            error: erro.code === 'LIMIT_FILE_SIZE' ? 'O comprovante deve ter até 10 MB.' : erro.message
        });
        try {
            const dados = JSON.parse(req.body.dados);
            if (!dados || typeof dados !== 'object' || Array.isArray(dados)) throw new Error();
            req.body = dados;
        } catch {
            return res.status(400).json({ error: 'Dados do pedido inválidos.' });
        }
        next();
    });
}

router.get('/', pedidoController.listar);
router.get('/:id/comprovante', pedidoController.comprovante);
router.post('/', receberPedido, pedidoController.criar);
router.patch('/:id/status', pedidoController.atualizarStatus);
router.put('/:id', pedidoController.atualizar);
router.delete('/:id', pedidoController.excluir);

module.exports = router;