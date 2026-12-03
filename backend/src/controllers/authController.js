const bcrypt = require('bcryptjs');
const prisma = require('../config/database');

const {
  gerarToken,
  camposUsuario
} = require('../middlewares/autenticacaoMiddleware');

const CARGOS_DISPONIVEIS = [
  'Gerente',
  'Gerente de produção',
  'Gerente de estoque',
  'Gerente de pedidos',
  'Outro'
];

function texto(valor) {
  return typeof valor === 'string' ? valor.trim() : '';
}

function emailValido(email) {
  return (
    email.length <= 100 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  );
}

function senhaValida(senha) {
  return (
    typeof senha === 'string' &&
    senha.length >= 8 &&
    !bcrypt.truncates(senha)
  );
}

// CADASTRO DE USUÁRIO!!!!!!!!!
async function cadastrar(req, res) {
  try {
    const {
      nome_usuario,
      telefone_usuario,
      email_usuario,
      senha_usuario,
      tipo_cadastro,
      nome_fabrica,
      senha_fabrica,
      cargo_usuario
    } = req.body || {};

    const nome = texto(nome_usuario);
    const telefone = texto(telefone_usuario);
    const email = texto(email_usuario).toLowerCase();
    const nomeFabrica = texto(nome_fabrica);
    const cargo = texto(cargo_usuario);

    //validação dos campos pessoais
    if (!nome || nome.length > 60) {
      return res.status(400).json({
        error: 'Informe um nome válido de até 60 caracteres.'
      });
    }

    if (!telefone || telefone.length > 15) {
      return res.status(400).json({
        error: 'Informe um telefone válido de até 15 caracteres.'
      });
    }

    if (!emailValido(email)) {
      return res.status(400).json({
        error: 'Informe um e-mail válido.'
      });
    }

    if (!senhaValida(senha_usuario)) {
      return res.status(400).json({
        error: 'A senha pessoal deve possuir pelo menos 8 caracteres e até 72 bytes.'
      });
    }

    //validação dos dados da fábrica
    if (!nomeFabrica || nomeFabrica.length > 80) {
      return res.status(400).json({
        error: 'Informe um nome válido para a fábrica.'
      });
    }

    if (!['criar', 'ingressar'].includes(tipo_cadastro)) {
      return res.status(400).json({
        error: 'Selecione um tipo de cadastro válido.'
      });
    }

    if (
      typeof senha_fabrica !== 'string' ||
      !senha_fabrica ||
      bcrypt.truncates(senha_fabrica)
    ) {
      return res.status(400).json({
        error: 'Informe uma senha válida para a fábrica.'
      });
    }

    if (tipo_cadastro === 'criar' && !senhaValida(senha_fabrica)) {
      return res.status(400).json({
        error: 'A senha da nova fábrica deve possuir pelo menos 8 caracteres.'
      });
    }

    if (
      tipo_cadastro === 'ingressar' &&
      !CARGOS_DISPONIVEIS.includes(cargo)
    ) {
      return res.status(400).json({
        error: 'Selecione um cargo válido.'
      });
    }

    // verifica se já existe uma conta com o email
    const usuarioExistente = await prisma.usuario.findUnique({
      where: {
        email_usuario: email
      },
      select: {
        id_usuario: true
      }
    });

    if (usuarioExistente) {
      return res.status(409).json({
        error: 'Já existe uma conta cadastrada com esse e-mail.'
      });
    }

    // Verifica se a fábrica ja existe
    const fabricaExistente = await prisma.fabrica.findUnique({
      where: {
        nome_fabrica: nomeFabrica
      },
      select: {
        id_fabrica: true,
        nome_fabrica: true,
        senha_fabrica: true
      }
    });

    let usuario;

    //OPÇÃO 1: CADASTRAR UMA NOVA FÁBRICA
    if (tipo_cadastro === 'criar') {
      if (fabricaExistente) {
        return res.status(409).json({
          error: 'Já existe uma fábrica cadastrada com esse nome.'
        });
      }

      const hashSenhaUsuario = await bcrypt.hash(senha_usuario, 12);
      const hashSenhaFabrica = await bcrypt.hash(senha_fabrica, 12);

      //a fábrica e o usuário são criados no mesmo passo
      usuario = await prisma.$transaction(async (tx) => {
        const novaFabrica = await tx.fabrica.create({
          data: {
            nome_fabrica: nomeFabrica,
            senha_fabrica: hashSenhaFabrica
          },
          select: {
            id_fabrica: true,
            nome_fabrica: true
          }
        });

        const novoUsuario = await tx.usuario.create({
          data: {
            nome_usuario: nome,
            telefone_usuario: telefone,
            email_usuario: email,
            senha_usuario: hashSenhaUsuario,
            cargo_usuario: 'Gerente',
            nome_fabrica_usuario: novaFabrica.nome_fabrica,
            id_fabrica_usuario: novaFabrica.id_fabrica
          },
          select: camposUsuario
        });

        return novoUsuario;
      }, {
        maxWait: 10000,
        timeout: 20000
      });
    }

    //OPÇÃO 2: INGRESSAR EM UMA FÁBRICA EXISTENTE
    if (tipo_cadastro === 'ingressar') {
      if (!fabricaExistente || !fabricaExistente.senha_fabrica) {
        return res.status(401).json({
          error: 'Nome ou senha da fábrica incorretos.'
        });
      }

      //verifica a senha da fábrica
      const senhaCorreta = await bcrypt.compare(
        senha_fabrica,
        fabricaExistente.senha_fabrica
      );

      if (!senhaCorreta) {
        return res.status(401).json({
          error: 'Nome ou senha da fábrica incorretos.'
        });
      }

      const hashSenhaUsuario = await bcrypt.hash(senha_usuario, 12);

      usuario = await prisma.usuario.create({
        data: {
          nome_usuario: nome,
          telefone_usuario: telefone,
          email_usuario: email,
          senha_usuario: hashSenhaUsuario,
          cargo_usuario: cargo,
          nome_fabrica_usuario: fabricaExistente.nome_fabrica,
          id_fabrica_usuario: fabricaExistente.id_fabrica
        },
        select: camposUsuario
      });
    }

    // gera a autenticação após o cadastro
    const token = gerarToken(usuario.id_usuario);

    return res.status(201).json({
      mensagem: 'Cadastro realizado com sucesso.',
      token,
      usuario
    });

  } catch (erro) {
    //impede cadastros duplicados mesmo em requisições simultâneas
    if (erro.code === 'P2002') {
      return res.status(409).json({
        error: 'Já existe uma conta ou fábrica com os dados informados.'
      });
    }

    console.error('Erro no cadastro:', erro);

    return res.status(500).json({
      error: 'Erro interno ao realizar o cadastro.'
    });
  }
}

// LOGIN!!!!!
async function login(req, res) {
  try {
    const {
      email_usuario,
      senha_usuario
    } = req.body || {};

    const email = texto(email_usuario).toLowerCase();

    if (
      !emailValido(email) ||
      typeof senha_usuario !== 'string' ||
      !senha_usuario ||
      bcrypt.truncates(senha_usuario)
    ) {
      return res.status(400).json({
        error: 'Informe um e-mail e uma senha válidos.'
      });
    }

    // Localiza o usuário pelo e-mail
    const usuario = await prisma.usuario.findUnique({
      where: {
        email_usuario: email
      },
      select: {
        ...camposUsuario,
        senha_usuario: true
      }
    });

    if (!usuario || !usuario.senha_usuario) {
      return res.status(401).json({
        error: 'E-mail ou senha incorretos.'
      });
    }

    //Compara a senha informada com o hash armazenado
    const senhaCorreta = await bcrypt.compare(
      senha_usuario,
      usuario.senha_usuario
    );

    if (!senhaCorreta) {
      return res.status(401).json({
        error: 'E-mail ou senha incorretos.'
      });
    }

    if (!usuario.id_fabrica_usuario || !usuario.fabrica) {
      return res.status(403).json({
        error: 'O usuário não está vinculado a uma fábrica.'
      });
    }

    const token = gerarToken(usuario.id_usuario);

    // Remove o hash da senha antes de retornar os dados
    const {
      senha_usuario: senhaProtegida,
      ...usuarioSeguro
    } = usuario;

    return res.status(200).json({
      mensagem: 'Login realizado com sucesso.',
      token,
      usuario: usuarioSeguro
    });

  } catch (erro) {
    console.error('Erro no login:', erro);

    return res.status(500).json({
      error: 'Erro interno ao realizar o login.'
    });
  }
}

//CONSULTA DO USUÁRIO AUTENTICADO
function usuarioAutenticado(req, res) {
  return res.status(200).json({
    usuario: req.usuario
  });
}

module.exports = { cadastrar, login, usuarioAutenticado };