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

app.use(cors({
  origin: [
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    'https://sublime-nu-lac.vercel.app'
  ],
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

app.use(express.json());

app.get('/', (req, res) => {
  res.json({
    mensagem: 'API DO SUBLIME FUNCIONANDO!'
  });
});

// Rotas de cadastro, login e autenticação.
app.use('/api/auth', authRoutes);

// Módulos do sistema.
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