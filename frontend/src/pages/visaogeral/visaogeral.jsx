import { API_URL } from "../../services/api.js";
import "./visaogeral.css";
import Sidebar from "../../componentes/Sidebar/Sidebar.jsx";
import Header from "../../componentes/Header/Header.jsx";
import Button from "../../componentes/Button/Button.jsx";
import { useNavigate } from "react-router-dom";
import { motion } from "motion/react";
import { useState, useEffect } from "react";

function VisaoGeral() {
  const navigate = useNavigate();

  // Estados para controlar os dois popups separadamente
  const [modalMetasAberto, setModalMetasAberto] = useState(false);
  const [modalPedidosAberto, setModalPedidosAberto] = useState(false);

  // Todos os indicadores e listas vêm da mesma consulta ao backend.
  const [resumo, setResumo] = useState(null);
  const [erroResumo, setErroResumo] = useState(false);

  // Atualiza ao abrir a tela, voltar à aba ou enquanto ela estiver aberta.
  useEffect(() => {
    let componenteAtivo = true;
    let consultando = false;
    const carregarIndicadores = async () => {
      if (!componenteAtivo || consultando) return;
      consultando = true;
      try {
        const api = API_URL;
        const resposta = await fetch(`${api}/dashboard/resumo`, { cache: "no-store" });
        if (!resposta.ok) throw new Error("Erro ao buscar os indicadores.");
        const resultado = await resposta.json();
        if (!resultado.data) throw new Error("Resposta inválida do backend.");
        if (!componenteAtivo) return;
        setResumo(resultado.data);
        setErroResumo(false);
      } catch (erro) {
        console.error("Erro ao carregar indicadores:", erro);
        if (componenteAtivo) {
          setResumo(null);
          setErroResumo(true);
        }
      } finally {
        consultando = false;
      }
    };

    carregarIndicadores();
    const intervalo = window.setInterval(carregarIndicadores, 30000);
    window.addEventListener("focus", carregarIndicadores);
    return () => {
      componenteAtivo = false;
      window.clearInterval(intervalo);
      window.removeEventListener("focus", carregarIndicadores);
    };
  }, []);

  const indisponivel = erroResumo ? "—" : "...";
  const formatarMoeda = (valor) => Number(valor).toLocaleString("pt-BR", {
    style: "currency", currency: "BRL"
  });
  const pedidosAbertos = resumo?.pedidosAbertos ?? indisponivel;
  const itensEmBaixa = resumo?.itensEmBaixa ?? indisponivel;
  const variacao = resumo?.variacaoFaturamento;
  const variacaoTexto = !resumo ? indisponivel : variacao == null
    ? "Sem base de comparação"
    : `${variacao > 0 ? "+" : ""}${variacao.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}% vs. mês anterior`;

  const kpis = [
    {
      titulo: "Faturamento (mês)",
      valor: resumo?.faturamentoMes == null ? indisponivel : formatarMoeda(resumo.faturamentoMes),
      variacao: variacaoTexto,
      tipo: variacao < 0 ? "negativo" : "positivo",
      icone: (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 2v20" />
          <path d="M17 5.5C16.2 4.5 14.8 4 13.2 4h-2.1C8.8 4 7 5.5 7 7.5S8.8 11 11.1 11h1.8c2.3 0 4.1 1.5 4.1 3.5S15.2 18 12.9 18h-2.1c-1.6 0-3-.5-3.8-1.5" />
        </svg>
      ),
    },
    {
      titulo: "Pedidos abertos",
      valor: pedidosAbertos,
      variacao: resumo?.pedidosAbertosHoje == null ? indisponivel : `+${resumo.pedidosAbertosHoje} hoje`,
      tipo: "positivo",
      icone: (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M6 3h12v18H6z" />
          <path d="M9 7h6" />
          <path d="M9 11h6" />
          <path d="M9 15h4" />
        </svg>
      ),
    },
    {
      titulo: "Produção em andamento",
      valor: resumo?.producaoEmAndamento == null ? indisponivel : resumo.producaoEmAndamento,
      variacao: "Ordens ativas",
      tipo: "positivo",
      icone: (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M3 7h18v14H3z" />
          <path d="M7 7V4h10v3" />
          <path d="M3 12h18" />
          <path d="M10 12v2h4v-2" />
        </svg>
      ),
    },
    {
      titulo: "Itens em baixa",
      valor: itensEmBaixa,
      variacao: "Reposição urgente",
      tipo: "negativo",
      icone: (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 3L22 20H2L12 3z" />
          <path d="M12 9v5" />
          <path d="M12 17h.01" />
        </svg>
      ),
    },
  ];

  // A tela principal mostra os quatro pedidos mais novos; o modal mostra todos.
  const pedidosRecentes = resumo?.pedidosRecentes || [];
  const produtosLucrativos = resumo?.produtosLucrativos || [];
  const mensagemLista = (mensagem) => erroResumo ? "Não foi possível carregar os dados." : !resumo ? "Carregando..." : mensagem;

  const metas = [
    {
      titulo: "Zerar todos os pedidos atrasados em 4 dias",
      descricao:
        "Zerar os 5 pedidos atrasados: Mousse de limão, Donuts Formigueiro, Bolos de Cenoura e Copos da Felicidade",
      status: "Aguardando",
      horario: "15/09 09h",
    },
    {
      titulo: "Planejar produção",
      descricao: "Planejar produção do mês em até 2 dias",
      status: "Pronto",
      horario: "Hoje",
    },
    {
      titulo: "Produzir 200 bolos de cenoura",
      descricao: "Produzir 200 bolos de cenoura até o final da semana",
      status: "Em produção",
      horario: "18/09 13h",
    },
  ];

  const classeStatus = (status) =>
    "status" +
    status
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/\s+(.)/g, (correspondencia, letra) =>
        letra.toUpperCase()
      );

  return (
    <div className="tudoVisaoGeral">
      <Sidebar paginaAtiva="Visão geral" />

      <div className="tudoMenosSidebar tudoMenosSidebarVisaoGeral">
        <Header nomeIndustria="Sweet Sunset" />

        <div className="conteudoVisaoGeral conteudoVisaoGeral2">

          <div className="topoVisaoGeral">
            <h1 className="tituloVisaoGeral">Visão geral</h1>
            <p className="subtituloVisaoGeral">
              Resumo da sua indústria hoje
            </p>
          </div>

          <div className="cardsKpi">
            {kpis.map((k, i) => (
              <div className="cardKpi" key={i}>
                <div className="topoCardKpi">
                  <span className="iconeKpi">{k.icone}</span>
                  <p className="tituloKpi">{k.titulo}</p>
                </div>

                <p className="valorKpi">{k.valor}</p>

                <span className={`badgeKpi ${k.tipo}`}>
                  {k.variacao}
                </span>
              </div>
            ))}
          </div>

          <div className="linhaPrincipal">

            <div className="pedidosRecentes">
              <div className="cabecalhoSecao">
                <h2>Pedidos recentes</h2>

                <button
                  className="botaoVerTodos"
                  onClick={() => setModalPedidosAberto(true)}
                >
                  Ver todos
                </button>
              </div>

              <div className="listaPedidosRecentes">
                {pedidosRecentes.length === 0 && <p>{mensagemLista("Nenhum pedido cadastrado.")}</p>}
                {pedidosRecentes.slice(0, 4).map((p, i) => (
                  <div className="cardPedidoRecente" key={p.id}>
                    <div className="dadosPedido">
                      <h3>{p.cliente}</h3>
                      <p>{p.itens}</p>
                    </div>

                    <div className="ladoDireitoPedido">
                      <span
                        className={`statusPedido ${classeStatus(p.status)}`}
                      >
                        {p.status}
                      </span>

                      <span className="horarioPedido">
                        {p.horario}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="produtosLucrativos">
              <h2>Produtos mais lucrativos</h2>

              <div className="listaProdutos">
                {produtosLucrativos.length === 0 && <p>{mensagemLista("Nenhum produto com margem cadastrada.")}</p>}
                {produtosLucrativos.map((p, i) => (
                  <div className="cardProduto" key={p.id}>
                    <div className="dadosPedido">
                      <h3>
                        <span className="posicaoProduto">
                          {p.posicao}
                        </span>{" "}
                        {p.nome}
                      </h3>

                      <p>
                        Produzidos:{" "}
                        {p.produzidos}
                      </p>

                      <p className="lucroProduto">
                        Lucro: {p.lucro == null ? "Não informado" : formatarMoeda(p.lucro)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

          </div>

          <div className="linhaInferior">

            <div className="metas">
              <h2>Metas</h2>

              <ul className="listaMetas">
                {metas.map((m, i) => (
                  <li key={i} className="itemMeta">
                    <div className="topoItemMeta">
                      <div className="flexRow">
                        <h3>{m.titulo}</h3>

                        {m.status && (
                          <span
                            className={`statusPedido ${classeStatus(m.status)}`}
                          >
                            {m.status}
                          </span>
                        )}
                      </div>

                      <p className="descricaoMeta">
                        {m.descricao}
                      </p>

                      <span
                        className="horarioPedido"
                        style={{ marginTop: "4px" }}
                      >
                        {m.horario}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>

              <button
                className="botaoVerMais"
                onClick={() => setModalMetasAberto(true)}
              >
                Ver mais
              </button>
            </div>

            <div className="atalhosRapidos">
              <h2>Atalhos rápidos</h2>

              <div className="listaAtalhos">

                <button
                  className="botaoAtalho"
                  onClick={() => navigate("/pedidos")}
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M16 10a4 4 0 0 1-8 0" />
                    <path d="M3.103 6.034h17.794" />
                    <path d="M3.4 5.467a2 2 0 0 0-.4 1.2V20a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6.667a2 2 0 0 0-.4-1.2l-2-2.667A2 2 0 0 0 17 2H7a2 2 0 0 0-1.6.8z" />
                  </svg>

                  Nova ordem
                </button>

                <button
                  className="botaoAtalho"
                  onClick={() => navigate("/producao")}
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M17 21a1 1 0 0 0 1-1v-5.35c0-.457.316-.844.727-1.041a4 4 0 0 0-2.134-7.589 5 5 0 0 0-9.186 0 4 4 0 0 0-2.134 7.588c.411.198.727.585.727 1.041V20a1 1 0 0 0 1 1Z" />
                    <path d="M6 17h12" />
                  </svg>

                  Iniciar produção
                </button>

                <button
                  className="botaoAtalho"
                  onClick={() => navigate("/estoque")}
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M21 8 12 3 3 8v8l9 5 9-5V8Z" />
                    <path d="M3 8l9 5 9-5M12 13v8" />
                  </svg>

                  Entrada de insumos
                </button>

                <button
                  className="botaoAtalho"
                  onClick={() => navigate("/dashboard")}
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <rect x="4" y="12" width="4" height="8" rx="1" />
                    <rect x="10" y="7" width="4" height="13" rx="1" />
                    <rect x="16" y="3" width="4" height="17" rx="1" />
                  </svg>

                  Relatórios
                </button>

              </div>
            </div>

          </div>
        </div>
      </div>

      {/* Modal de Metas */}
      {modalMetasAberto && (
        <div className="modalOverlay">
          <div className="modalConteudo">

            <div className="modalCabecalho">
              <h2>Todas as Metas</h2>

              <button
                className="botaoFecharModal"
                onClick={() => setModalMetasAberto(false)}
              >
                &times;
              </button>
            </div>

            <div className="modalCorpo">
              <ul className="listaMetas">
                {metas.map((m, i) => (
                  <li key={i} className="itemMeta">
                    <div className="topoItemMeta">

                      <div className="flexRow">
                        <h3>{m.titulo}</h3>

                        {m.status && (
                          <span
                            className={`statusPedido ${classeStatus(m.status)}`}
                          >
                            {m.status}
                          </span>
                        )}
                      </div>

                      <p className="descricaoMeta">
                        {m.descricao}
                      </p>

                      <span
                        className="horarioPedido"
                        style={{ marginTop: "4px" }}
                      >
                        {m.horario}
                      </span>

                    </div>
                  </li>
                ))}
              </ul>
            </div>

          </div>
        </div>
      )}

      {/* Modal de Pedidos Recentes */}
      {modalPedidosAberto && (
        <div className="modalOverlay">
          <div className="modalConteudo">

            <div className="modalCabecalho">
              <h2>Todos os Pedidos</h2>

              <button
                className="botaoFecharModal"
                onClick={() => setModalPedidosAberto(false)}
              >
                &times;
              </button>
            </div>

            <div className="modalCorpo">
              <div className="listaPedidosRecentes">
                {pedidosRecentes.length === 0 && <p>{mensagemLista("Nenhum pedido cadastrado.")}</p>}
                {pedidosRecentes.map((p, i) => (
                  <div className="cardPedidoRecente" key={p.id}>

                    <div className="dadosPedido">
                      <h3>{p.cliente}</h3>
                      <p>{p.itens}</p>
                    </div>

                    <div className="ladoDireitoPedido">
                      <span
                        className={`statusPedido ${classeStatus(p.status)}`}
                      >
                        {p.status}
                      </span>

                      <span className="horarioPedido">
                        {p.horario}
                      </span>
                    </div>

                  </div>
                ))}
              </div>
            </div>

          </div>
        </div>
      )}

    </div>
  );
}

export default VisaoGeral;