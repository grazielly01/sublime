/*

ANOTAÇÃO IMPORTANTE: EXPLICAÇÃO DOS ALERTAS:
-quantidade em estoque igual ou inferior à quantidade minima     (MÉDIA)
-quantidade em estoque sendo zero                                (ALTA)
-insumo faltando de 8 a 30 dias pra vencer                       (MÉDIA)
-insumo faltando de 0 a 7 dias pra vencer                        (ALTA)
-pedido com status "aguardando"                                  (MÉDIA)
-pedido com qualquer outro status, menos entregue e cancelado    (BAIXA)
-ordem cancelada                                                 (BAIXA)
-ordem com 7 ou mais produtos para produzir                      (MÉDIA)
-ordem com data de entrega em 3 dias                             (MÉDIA)
-total de saídas do mês superior ao total de entradas            (ALTA)
-saídas do mês atingindo 80% a 100% das entradas                 (MEDIA)

*/


import { useState, useEffect } from "react";
import "./alertas.css";
import Sidebar from "../../componentes/Sidebar/Sidebar.jsx";
import Header from "../../componentes/Header/Header.jsx";
import Alert from "../../componentes/Alerts/Alerts.jsx";
import { fetchAutenticado,  API_URL } from "../../services/api.js";

function Alertas() {
  const [alertas, setAlertas] = useState([]);
  const [filtroAtivo, setFiltroAtivo] = useState("TODOS");
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");

  const opcoesFiltro = [
    { label: "Todos", value: "TODOS" },
    { label: "Pedidos", value: "PEDIDOS" },
    { label: "Estoque", value: "ESTOQUE" },
    { label: "Financeiro", value: "FINANCEIRO" },
    { label: "Produção", value: "PRODUCAO" },
  ];

  // Buscar alertas no backend
  const carregarAlertas = async (categoria, signal) => {
    try {
      setCarregando(true);
      setErro("");

      const url =
        categoria && categoria !== "TODOS"
          ? `${API_URL}/alertas?categoria=${encodeURIComponent(categoria)}`
          : `${API_URL}/alertas`;

      const response = await fetchAutenticado(url, {
        signal,
        headers: {
          Accept: "application/json",
        },
      });

      if (!response.ok) {
        throw new Error(`Erro HTTP: ${response.status}`);
      }

      const result = await response.json();

      if (!Array.isArray(result.data)) {
        throw new Error("Resposta inválida do backend.");
      }

      if (!signal.aborted) {
        setAlertas(result.data);
      }
    } catch (error) {
      if (!signal.aborted) {
        console.error("Erro ao carregar alertas:", error);
        setAlertas([]);
        setErro(`Não foi possível carregar os alertas. ${error.message}`);
      }
    } finally {
      if (!signal.aborted) {
        setCarregando(false);
      }
    }
  };

  // Atualizar quando mudar o filtro
  useEffect(() => {
    const controller = new AbortController();
    carregarAlertas(filtroAtivo, controller.signal);
    return () => controller.abort();
  }, [filtroAtivo]);

  // Dispensar alerta
  const dispensarAlerta = async (id) => {
    try {
      const response = await fetchAutenticado(`${API_URL}/alertas/${encodeURIComponent(id)}`, {
        method: "DELETE",
        headers: {
          Accept: "application/json",
        },
      });

      if (!response.ok) {
        throw new Error(`Erro HTTP: ${response.status}`);
      }

      setAlertas((prev) => prev.filter((item) => item.id !== id));
    } catch (error) {
      console.error("Erro ao dispensar alerta:", error);
      alert("Não foi possível dispensar o alerta.");
    }
  };

  return (
    <div className="tudoAlertas">
      <Sidebar paginaAtiva="Alertas" />

      <div className="tudoMenosSidebar">
        <Header />

        <div className="conteudoAlertas conteudoAlertas2">
          <h1 className="tituloAlertas">Alertas</h1>

          <p className="subtituloAlertas">
            Notificações automáticas de estoque, validade,
            financeiro, pedidos e produção.
          </p>

          {/* Filtros */}
          <div className="filtrosAlertas">
            {opcoesFiltro.map((opcao) => (
              <div
                key={opcao.value}
                className={`filtroAlerta ${
                  filtroAtivo === opcao.value ? "ativo" : ""
                }`}
                onClick={() => setFiltroAtivo(opcao.value)}
                style={{ cursor: "pointer" }}
              >
                {opcao.label}
              </div>
            ))}
          </div>

          {/* Lista de alertas */}
          <div className="listaAlertas">
            {carregando ? (
              <p style={{ marginTop: "20px" }}>Carregando alertas...</p>
            ) : erro ? (
              <p style={{ marginTop: "20px" }}>{erro}</p>
            ) : alertas.length === 0 ? (
              <p style={{ marginTop: "20px" }}>
                Nenhum alerta nesta categoria.
              </p>
            ) : (
              alertas.map((alerta) => (
                <Alert
                  key={alerta.id}
                  id={alerta.id}
                  titulo={alerta.titulo}
                  descricao={alerta.descricao}
                  prioridade={alerta.prioridade?.toLowerCase()}
                  onDispensar={() => dispensarAlerta(alerta.id)}
                />
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default Alertas;