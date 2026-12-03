import { useEffect, useState } from "react";
import "./App.css";
import { API_URL, obterToken, salvarSessao, encerrarSessao, fetchAutenticado } from "./services/api.js";
import Sidebar from "./componentes/Sidebar/Sidebar.jsx";
import { Routes, Route, Navigate, useLocation } from "react-router-dom";

// Importando páginas
import Login from "./pages/login/login.jsx";
import Cadastro from "./pages/cadastro/cadastro.jsx";
import EsqueciSenha from "./pages/login/esqueciSenha.jsx";
import Estoque from "./pages/estoque/estoque.jsx";
import Pedidos from "./pages/pedidos/pedidos.jsx";
import Produtos from "./pages/produtos/produtos.jsx";
import Alertas from "./pages/alertas/alertas.jsx";
import MinhaConta from "./pages/minhaConta/minhaConta.jsx";
import Calendario from "./pages/calendario/calendario.jsx";
import Sair from "./pages/sair/sair.jsx";
import Dashboard from "./pages/dashboard/dashboard.jsx";

import FluxoCaixa from "./pages/fluxocaixa/FluxoCaixa.jsx";

import Configuracoes from "./pages/configuracoes/configuracoes.jsx";
import EquipeConfig from "./pages/configuracoes/equipeConfig.jsx";
import DadosConfig from "./pages/configuracoes/dadosConfig.jsx";
import SistemaConfig from "./pages/configuracoes/sistemaConfig.jsx";
import SegurancaConfig from "./pages/configuracoes/segurancaConfig.jsx";

import Producao from "./pages/Producao/Producao.jsx";

import VisaoGeral from "./pages/visaogeral/visaogeral.jsx";





function App() {
  const location = useLocation();
  const token = obterToken();
  const [sessao, setSessao] = useState({ token: null, estado: "pendente" });
  const [tentativa, setTentativa] = useState(0);

  useEffect(() => {
    if (!token) return;
    let ativo = true;
    const controller = new AbortController();
    setSessao({ token, estado: "pendente" });
    (async () => {
      try {
        const resposta = await fetchAutenticado(`${API_URL}/auth/me`, { signal: controller.signal, cache: "no-store" });
        if (!ativo || obterToken() !== token) return;
        if (resposta.status === 401 || resposta.status === 403) {
          encerrarSessao();
          setSessao({ token, estado: "invalida" });
          return;
        }
        if (!resposta.ok) throw new Error("Falha ao validar sessão.");
        const dados = await resposta.json();
        if (!ativo || obterToken() !== token) return;
        if (!dados.usuario?.fabrica?.id_fabrica) throw new Error("Sessão inválida.");
        salvarSessao(token, dados.usuario);
        setSessao({ token, estado: "valida" });
      } catch (error) {
        if (ativo && obterToken() === token) setSessao({ token, estado: "erro" });
      }
    })();
    return () => { ativo = false; controller.abort(); };
  }, [token, tentativa]);

  // Verifica se está em uma tela de autenticação (sem Sidebar)
  const isAuthPage =
    location.pathname === "/" ||
    location.pathname === "/login" ||
    location.pathname === "/cadastro" ||
    location.pathname === "/esqueci-senha";

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;

    document
      .querySelectorAll(".tudoMenosSidebar, .conteudoLogin")
      .forEach((el) => {
        el.scrollTop = 0;
      });
  }, [location.pathname]);

  if (!isAuthPage && !token) return <Navigate to="/login" replace />;
  if (!isAuthPage && (sessao.token !== token || sessao.estado !== "valida")) {
    return <main style={{ padding: 24 }}>
      {sessao.token === token && sessao.estado === "erro" ? <>
        <p>Não foi possível validar a sessão.</p>
        <button onClick={() => setTentativa(n => n + 1)}>Tentar novamente</button>{" "}
        <button onClick={() => { encerrarSessao(); window.location.replace("/login"); }}>Voltar ao login</button>
      </> : <p>Validando sessão...</p>}
    </main>;
  }
  if (isAuthPage && token && sessao.token === token && sessao.estado === "valida") return <Navigate to="/visaogeral" replace />;

  return (
    <div className="Fundo" style={{ padding: "0px" }}>
      {/* Sidebar só aparece fora das telas de autenticação */}
      {!isAuthPage && <Sidebar />}

      <div className={isAuthPage ? "conteudoLogin" : "tudoMenosSidebar"}>
        <Routes>
          {/* Tela inicial e autenticação */}
          <Route path="/" element={<Login />} />
          <Route path="/login" element={<Login />} />
          <Route path="/cadastro" element={<Cadastro />} />
          <Route path="/esqueci-senha" element={<EsqueciSenha />} />

          {/* Estoque */}
          <Route path="/estoque" element={<Estoque />} />
          <Route path="/estoque/registrar" element={<Navigate to="/estoque" replace />} />
          <Route path="/estoque/detalhes/" element={<Navigate to="/estoque" replace />} />
          <Route path="/estoque/apagar/" element={<Navigate to="/estoque" replace />} />

          {/* Pedidos */}
          <Route path="/pedidos" element={<Pedidos />} />
          <Route path="/pedidos/registrar" element={<Navigate to="/pedidos" replace />} />
          <Route path="/pedidos/detalhes/:id" element={<Navigate to="/pedidos" replace />} />
          <Route path="/pedidos/apagar/" element={<Navigate to="/pedidos" replace />} />

          {/* Produtos */}
          <Route path="/produtos" element={<Produtos />} />
          <Route path="/produtos/registrar" element={<Navigate to="/produtos" replace />} />
          <Route path="/produtos/detalhes" element={<Navigate to="/produtos" replace />} />
          <Route path="/produtos/apagar" element={<Navigate to="/produtos" replace />} />

          {/* Calendário */}
          <Route path="/calendario/registrar" element={<Navigate to="/calendario" replace />} />
          <Route path="/calendario/detalhes" element={<Navigate to="/calendario" replace />} />
          <Route path="/calendario/apagar" element={<Navigate to="/calendario" replace />} />
          <Route path="/calendario" element={<Calendario />} />

          {/* Outras páginas */}
          <Route path="/alertas" element={<Alertas />} />
          <Route path="/minhaConta" element={<MinhaConta />} />
          <Route path="/sair" element={<Sair />} />
          <Route path="/dashboard" element={<Dashboard />} />

          {/* Fluxo de caixa */}
          <Route path="/fluxocaixa" element={<FluxoCaixa />} />
          <Route path="/fluxocaixaregistrar" element={<Navigate to="/fluxocaixa" replace />} />
          <Route path="/fluxocaixaentrada" element={<Navigate to="/fluxocaixa" replace />} />
          <Route path="/fluxocaixamovimentacao" element={<Navigate to="/fluxocaixa" replace />} />
          <Route path="/fluxocaixadespesa" element={<Navigate to="/fluxocaixa" replace />} />
          <Route path="/fluxocaixadetalhes" element={<Navigate to="/fluxocaixa" replace />} />
          <Route path="/fluxocaixasaida" element={<Navigate to="/fluxocaixa" replace />} />
          <Route path="/fluxocaixaexcluir1" element={<Navigate to="/fluxocaixa" replace />} />

          {/* Visão geral */}
          <Route path="/visaogeral" element={<VisaoGeral />} />
          <Route path="/metavisaogeral" element={<Navigate to="/dashboard" replace />} />
          <Route path="/registrarmeta" element={<Navigate to="/dashboard" replace />} />
          <Route path="/detalhesmeta/:id" element={<Navigate to="/dashboard" replace />} />
          <Route path="/excluirmeta/:id" element={<Navigate to="/dashboard" replace />} />

          {/* Produção */}
          <Route path="/producao" element={<Producao />} />
          <Route path="/registrarproducao" element={<Navigate to="/producao" replace />} />
          <Route path="/detalhesordem/:id" element={<Navigate to="/producao" replace />} />
          <Route path="/excluirordem/:id" element={<Navigate to="/producao" replace />} />

          {/* Configurações */}
          <Route path="/configuracoes" element={<Configuracoes />} />
          <Route path="/equipeconfig" element={<EquipeConfig />} />
          <Route path="/dadosconfig" element={<DadosConfig />} />
          <Route path="/sistemaconfig" element={<SistemaConfig />} />
          <Route path="/segurancaconfig" element={<SegurancaConfig />} />
          <Route path="/registrarconfig" element={<Navigate to="/configuracoes" replace />} />

          {/* Qualquer rota inválida volta para o login */}
          <Route path="*" element={<Navigate to={token ? "/visaogeral" : "/login"} replace />} />
        </Routes>
      </div>
    </div>
  );
}

export default App;