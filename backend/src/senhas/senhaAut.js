const {
  autenticar
} = require('../middlewares/autenticacaoMiddleware');

module.exports = (req, res, next) => {
  return autenticar(req, res, () => {
    req.usuarioId = req.usuario.id_usuario;

    return next();
  });
};