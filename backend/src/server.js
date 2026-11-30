require('dotenv').config();

const app = require('./app');

const PORT = Number(process.env.PORT) || 3000;

// Inicia o servidor e mantém o processo ativo.
const server = app.listen(PORT, '0.0.0.0');

// Confirma que o servidor realmente está escutando a porta.
server.on('listening', () => {
    console.log(`🚀 Servidor rodando na porta ${PORT}`);
});

// Mostra possíveis erros durante a inicialização.
server.on('error', (erro) => {
    console.error('Erro ao iniciar o servidor:', erro);
    process.exit(1);
});

// Mostra se o servidor for encerrado inesperadamente.
server.on('close', () => {
    console.error('O servidor foi encerrado.');
});