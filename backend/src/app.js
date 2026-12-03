const express = require('express');
const cors = require('cors');

const authRoutes = require('./routes/authRoutes');
const usuarioRoutes = require('./routes/usuarioRoutes');
const estoqueRoutes = require('./routes/estoqueRoutes');
const dashboardRoutes = require('./routes/dashboardRoutes');
const producaoRoutes = require('./routes/producaoRoutes');
const pedidoRoutes = require('./routes/pedidoRoutes');
const alertasRoutes = require('./routes/alertasRoutes');
const caixaRoutes = require('./routes/caixaRoutes');
const visaoGeralRoutes = require('./routes/visaoGeralRoutes');
const calendarioRoutes = require('./routes/calendarioRoutes');
const produtoRoutes = require('./routes/produtoRoutes');


const app = express();

app.use(cors());
app.use(express.json());

app.get('/', (req, res) => {
  res.json({
    mensagem: 'API DO SUBLIME FUNCIONANDO!'
  });
});

// Rotas de cadastro, login e autenticação.
app.use('/api/auth', authRoutes);

// Bloqueio temporário das rotas que ainda não possuem
// isolamento de dados por fábrica.
app.use('/api', (req, res) => {
  return res.status(503).json({
    error: 'Módulo temporariamente indisponível durante a implementação multiempresa.'
  });
});

app.use('/api/usuarios', usuarioRoutes);
app.use('/api/estoque', estoqueRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/producao', producaoRoutes);
app.use('/api/pedidos', pedidoRoutes);
app.use('/api/alertas', alertasRoutes);
app.use('/api/caixa', caixaRoutes);
app.use('/api/visaoGeral', visaoGeralRoutes);
app.use('/api/calendario', calendarioRoutes);
app.use('/api/produtos', produtoRoutes);

module.exports = app;