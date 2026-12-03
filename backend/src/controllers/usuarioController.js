const prisma = require('../config/database');
const authController = require('./authController');

function identificarTipoFoto(buffer) {
  if (
    buffer.length >= 8 &&
    buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
  ) {
    return 'image/png';
  }

  if (
    buffer.length >= 3 &&
    buffer[0] === 255 &&
    buffer[1] === 216 &&
    buffer[2] === 255
  ) {
    return 'image/jpeg';
  }

  if (
    buffer.length >= 12 &&
    buffer.toString('ascii', 0, 4) === 'RIFF' &&
    buffer.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return 'image/webp';
  }

  return null;
}

function formatarFoto(usuario) {
  if (!usuario.foto_usuario || !usuario.tipo_foto_usuario) {
    return null;
  }

  const base64 = Buffer.from(usuario.foto_usuario).toString('base64');

  return `data:${usuario.tipo_foto_usuario};base64,${base64}`;
}

class UsuarioController {
  async listar(req, res) {
    try {
      const usuarios = await prisma.usuario.findMany({
        where: {
          id_fabrica_usuario: req.idFabrica
        },
        orderBy: { id_usuario: 'desc' },
        select: {
          id_usuario: true,
          nome_usuario: true,
          email_usuario: true,
          cargo_usuario: true
        }
      });

      return res.json(usuarios.map((usuario) => ({
        id: usuario.id_usuario,
        nome: usuario.nome_usuario,
        email: usuario.email_usuario,
        cargo: usuario.cargo_usuario
      })));
    } catch (error) {
      console.error('Erro ao listar usuários:', error);

      return res.status(500).json({
        error: 'Erro ao listar usuários.'
      });
    }
  }

  async criar(req, res) {
    const dados = req.body || {};

    req.body = {
      ...dados,
      nome_usuario: dados.nome_usuario ?? dados.nome,
      telefone_usuario: dados.telefone_usuario ?? dados.telefone,
      email_usuario: dados.email_usuario ?? dados.email,
      senha_usuario: dados.senha_usuario ?? dados.senha,
      cargo_usuario: dados.cargo_usuario ?? dados.cargo
    };

    return authController.cadastrar(req, res);
  }

  async login(req, res) {
    const dados = req.body || {};

    req.body = {
      ...dados,
      email_usuario: dados.email_usuario ?? dados.email,
      senha_usuario: dados.senha_usuario ?? dados.senha
    };

    return authController.login(req, res);
  }

  async perfil(req, res) {
    try {
      const id = Number(req.usuario?.id_usuario);

      if (!Number.isSafeInteger(id) || id <= 0) {
        return res.status(401).json({
          error: 'Usuário não autenticado.'
        });
      }

      const usuario = await prisma.usuario.findUnique({
        where: {
          id_usuario: id,
          id_fabrica_usuario: req.idFabrica
        },
        select: {
          id_usuario: true,
          nome_usuario: true,
          email_usuario: true,
          telefone_usuario: true,
          cargo_usuario: true
        }
      });

      if (!usuario) {
        return res.status(404).json({
          error: 'Usuário não encontrado.'
        });
      }

      return res.json({
        id: usuario.id_usuario,
        nome: usuario.nome_usuario,
        email: usuario.email_usuario,
        telefone: usuario.telefone_usuario,
        cargo: usuario.cargo_usuario
      });
    } catch (error) {
      console.error('Erro ao buscar perfil:', error);

      return res.status(500).json({
        error: 'Erro ao buscar perfil.'
      });
    }
  }

  async buscarFoto(req, res) {
    try {
      const usuario = await prisma.usuario.findUnique({
        where: {
          id_usuario: req.usuario.id_usuario,
          id_fabrica_usuario: req.idFabrica
        },
        select: {
          foto_usuario: true,
          tipo_foto_usuario: true
        }
      });

      if (!usuario) {
        return res.status(404).json({
          error: 'Usuário não encontrado.'
        });
      }

      res.set('Cache-Control', 'no-store');

      return res.json({
        foto: formatarFoto(usuario)
      });
    } catch (error) {
      console.error('Erro ao buscar foto:', error);

      return res.status(500).json({
        error: 'Erro ao buscar foto de perfil.'
      });
    }
  }

  async salvarFoto(req, res) {
    try {
      if (!req.file || !req.file.buffer) {
        return res.status(400).json({
          error: 'Selecione uma foto de perfil.'
        });
      }

      const tipo = identificarTipoFoto(req.file.buffer);

      if (!tipo || tipo !== req.file.mimetype) {
        return res.status(400).json({
          error: 'Envie uma imagem JPG, JPEG, PNG ou WEBP válida.'
        });
      }

      await prisma.usuario.update({
        where: {
          id_usuario: req.usuario.id_usuario,
          id_fabrica_usuario: req.idFabrica
        },
        data: {
          foto_usuario: new Uint8Array(req.file.buffer),
          tipo_foto_usuario: tipo
        },
        select: { id_usuario: true }
      });

      res.set('Cache-Control', 'no-store');

      return res.json({
        mensagem: 'Foto de perfil atualizada.',
        foto: formatarFoto({
          foto_usuario: req.file.buffer,
          tipo_foto_usuario: tipo
        })
      });
    } catch (error) {
      console.error('Erro ao salvar foto:', error);

      if (error.code === 'P2025') {
        return res.status(404).json({
          error: 'Usuário não encontrado.'
        });
      }

      return res.status(500).json({
        error: 'Erro ao salvar foto de perfil.'
      });
    }
  }

  async excluirFoto(req, res) {
    try {
      await prisma.usuario.update({
        where: {
          id_usuario: req.usuario.id_usuario,
          id_fabrica_usuario: req.idFabrica
        },
        data: {
          foto_usuario: null,
          tipo_foto_usuario: null
        },
        select: { id_usuario: true }
      });

      return res.json({
        mensagem: 'Foto de perfil excluída.',
        foto: null
      });
    } catch (error) {
      console.error('Erro ao excluir foto:', error);

      if (error.code === 'P2025') {
        return res.status(404).json({
          error: 'Usuário não encontrado.'
        });
      }

      return res.status(500).json({
        error: 'Erro ao excluir foto de perfil.'
      });
    }
  }
}

module.exports = new UsuarioController();