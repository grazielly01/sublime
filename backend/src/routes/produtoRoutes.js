const { Router } = require('express');
const multer = require('multer');
const produtoController = require('../controllers/produtoController');
const { autenticar } = require('../middlewares/autenticacaoMiddleware');

const router = Router();

router.use(autenticar);

// A foto fica na memória apenas durante o envio.
// O armazenamento definitivo é no MySQL.
const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: 10 * 1024 * 1024,
        files: 1,
        fields: 1,
        fieldSize: 512 * 1024,
        parts: 3
    },
    fileFilter: (req, file, cb) => {
        if (!['image/jpeg', 'image/png'].includes(file.mimetype)) {
            return cb(new Error('Envie uma imagem JPG, JPEG ou PNG.'));
        }

        cb(null, true);
    }
}).single('imagem');

// Mantém as requisições JSON antigas e recebe
// multipart só quando houver upload.
function receberProduto(req, res, next) {
    if (!req.is('multipart/form-data')) return next();

    upload(req, res, (erro) => {
        if (erro) {
            return res.status(
                erro.code === 'LIMIT_FILE_SIZE' ? 413 : 400
            ).json({
                error: erro.code === 'LIMIT_FILE_SIZE'
                    ? 'A imagem deve ter até 10 MB.'
                    : erro.message
            });
        }

        try {
            const dados = JSON.parse(req.body.dados);

            if (!dados || typeof dados !== 'object' || Array.isArray(dados)) {
                throw new Error();
            }

            req.body = dados;

        } catch {
            return res.status(400).json({
                error: 'Dados do produto inválidos.'
            });
        }

        next();
    });
}

router.get('/', produtoController.listar);
router.get('/:id/imagem', produtoController.imagem);
router.get('/:id', produtoController.buscar);

router.post('/', receberProduto, produtoController.criar);
router.put('/:id', receberProduto, produtoController.atualizar);

router.delete('/:id', produtoController.excluir);

module.exports = router;