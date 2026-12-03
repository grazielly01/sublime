const bcrypt = require('bcryptjs');
const prisma = require('../config/database');

async function cadastrarMariana() {
  const email = (process.env.MARIANA_EMAIL || '').trim().toLowerCase();
  const telefone = (process.env.MARIANA_TELEFONE || '').trim();

  const senhaUsuario = process.env.MARIANA_SENHA;
  const senhaFabrica = process.env.SWEET_SUNSET_SENHA;

  if (
    !email ||
    email.length > 100 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  ) {
    throw new Error('Informe um e-mail válido.');
  }

  if (!telefone || telefone.length > 15) {
    throw new Error('Informe um telefone válido.');
  }

  if (
    !senhaUsuario ||
    senhaUsuario.length < 8 ||
    bcrypt.truncates(senhaUsuario)
  ) {
    throw new Error('A senha pessoal deve possuir pelo menos 8 caracteres e até 72 bytes.');
  }

  if (
    !senhaFabrica ||
    senhaFabrica.length < 8 ||
    bcrypt.truncates(senhaFabrica)
  ) {
    throw new Error('A senha da fábrica deve possuir pelo menos 8 caracteres e até 72 bytes.');
  }

  const hashSenhaUsuario = await bcrypt.hash(senhaUsuario, 12);
  const hashSenhaFabrica = await bcrypt.hash(senhaFabrica, 12);

  const mariana = await prisma.$transaction(async (tx) => {
    const fabrica = await tx.fabrica.findUnique({
      where: {
        id_fabrica: 1
      },
      select: {
        id_fabrica: true,
        nome_fabrica: true,
        senha_fabrica: true
      }
    });

    if (!fabrica || fabrica.nome_fabrica !== 'Sweet Sunset') {
      throw new Error('A fábrica Sweet Sunset não foi localizada.');
    }

    const usuariosFabrica = await tx.usuario.count({
      where: {
        id_fabrica_usuario: 1
      }
    });

    if (usuariosFabrica > 0 || fabrica.senha_fabrica !== null) {
      throw new Error('A Sweet Sunset já foi inicializada. Cadastro interrompido.');
    }

    const usuarioExistente = await tx.usuario.findUnique({
      where: {
        email_usuario: email
      },
      select: {
        id_usuario: true
      }
    });

    if (usuarioExistente) {
      throw new Error('O e-mail informado já está cadastrado.');
    }

    // Define a senha da Sweet Sunset sem alterar seus outros dados.
    const resultado = await tx.fabrica.updateMany({
      where: {
        id_fabrica: 1,
        senha_fabrica: null
      },
      data: {
        senha_fabrica: hashSenhaFabrica
      }
    });

    if (resultado.count !== 1) {
      throw new Error('Não foi possível inicializar a senha da Sweet Sunset.');
    }

    // Cria Mariana na fábrica que já possui os registros.
    return tx.usuario.create({
      data: {
        nome_usuario: 'Mariana Oliveira Moraes',
        telefone_usuario: telefone,
        email_usuario: email,
        senha_usuario: hashSenhaUsuario,
        cargo_usuario: 'Gerente',
        nome_fabrica_usuario: fabrica.nome_fabrica,
        id_fabrica_usuario: fabrica.id_fabrica
      },
      select: {
        id_usuario: true,
        nome_usuario: true,
        email_usuario: true,
        cargo_usuario: true,
        id_fabrica_usuario: true,
        nome_fabrica_usuario: true
      }
    });
  }, {
    maxWait: 10000,
    timeout: 20000
  });

  console.log('Mariana cadastrada com sucesso!');
  console.table(mariana);
}

cadastrarMariana()
  .catch((erro) => {
    console.error('Não foi possível concluir o cadastro da Mariana.');
    console.error(erro.code || erro.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });