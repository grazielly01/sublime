import { useState, useEffect } from "react";
import "./Producao.css";
import "./registrarProducao.css";
import "./excluirOrdem.css";
import Sidebar from "../../componentes/Sidebar/Sidebar.jsx";
import Header from "../../componentes/Header/Header.jsx";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3000";

async function requisicao(caminho, metodo = "GET", dados) {
  const resposta = await fetch(`${API_URL}${caminho}`, {
    method: metodo,
    ...(dados === undefined ? {} : {
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(dados),
    }),
  });
  const resultado = await resposta.json().catch(() => null);
  if (!resposta.ok) {
    throw new Error(resultado?.mensagem || resultado?.error || `Erro HTTP ${resposta.status}`);
  }
  if (!resultado) throw new Error("Resposta inválida da API.");
  return resultado;
}

const API_PRODUCAO = "/producao";

function mapearOrdem(item) {
  const status = { NA_FILA: ["Na fila", "queued"], EM_ANDAMENTO: ["Em andamento", "progressing"], CONCLUIDO: ["Concluído", "finished"] }[item.status] || ["Na fila", "queued"];
  return { id: item.id, name: item.produto, team: item.equipe || "Equipe não informada", total: item.quantidadeTotal, done: item.quantidadeFeita, status: status[0], kind: status[1], prazo: item.prazo || "", time: item.tempoEstimado || "" };
}

export default function Producao() {
  const [orders, setOrders] = useState([]);

  // Estados do pop-up Registrar Nova Ordem
  const [modalNovaOrdemAberto, setModalNovaOrdemAberto] = useState(false);
  const [form, setForm] = useState({
    nome: "",
    quantidade: "",
    prazo: "",
  });

  // Estados do pop-up Detalhes da Ordem
  const [modalDetalhesOrdemAberto, setModalDetalhesOrdemAberto] = useState(false);
  const [ordemSelecionada, setOrdemSelecionada] = useState(null);
  const [editandoOrdem, setEditandoOrdem] = useState(false);

  // Estado do pop-up Confirmar Exclusão
  const [modalConfirmarExclusaoAberto, setModalConfirmarExclusaoAberto] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const carregarOrdens = async () => {
    try {
      const dados = await requisicao(API_PRODUCAO);
      if (!Array.isArray(dados.fila)) throw new Error("Resposta de produção inválida.");
      const lista = dados.fila.map(mapearOrdem);
      setOrders(lista);
      return lista;
    } catch (error) { alert(error.message); }
  };

  useEffect(() => { carregarOrdens(); }, []);

  const handleSubmitNovaOrdem = async (e) => {
    e.preventDefault();
    try {
      await requisicao(API_PRODUCAO, "POST", { produto: form.nome.trim(), quantidadeTotal: Number(form.quantidade), prazo: form.prazo });
      setForm({ nome: "", quantidade: "", prazo: "" });
      setModalNovaOrdemAberto(false);
      await carregarOrdens();
    } catch (error) { alert(error.message); }
  };

  const abrirDetalhesOrdem = (order) => {
    setOrdemSelecionada({ ...order });
    setEditandoOrdem(false);
    setModalDetalhesOrdemAberto(true);
  };

  const salvarEdicaoOrdem = async () => {
    if (!ordemSelecionada) return;
    try {
      await requisicao(`${API_PRODUCAO}/${encodeURIComponent(ordemSelecionada.id)}`, "PUT", { produto: ordemSelecionada.name.trim(), quantidadeTotal: Number(ordemSelecionada.total), prazo: ordemSelecionada.prazo });
      setEditandoOrdem(false);
      setModalDetalhesOrdemAberto(false);
      await carregarOrdens();
    } catch (error) { alert(error.message); }
  };

  const solicitarExclusaoOrdem = () => {
    setModalDetalhesOrdemAberto(false);
    setModalConfirmarExclusaoAberto(true);
  };

  const confirmarExclusaoOrdem = async () => {
    if (!ordemSelecionada) return;
    try {
      await requisicao(`${API_PRODUCAO}/${encodeURIComponent(ordemSelecionada.id)}`, "DELETE");
      setModalConfirmarExclusaoAberto(false);
      setOrdemSelecionada(null);
      await carregarOrdens();
    } catch (error) { alert(error.message); }
  };

  async function alterarStatus(index, status) {
    const ordem = orders[index];
    if (!ordem) return;
    try {
      await requisicao(`${API_PRODUCAO}/${encodeURIComponent(ordem.id)}/status`, "PATCH", { status });
      await carregarOrdens();
    } catch (error) { alert(error.message); }
  }

  function startOrder(index) { return alterarStatus(index, "EM_ANDAMENTO"); }
  function finishOrder(index) { return alterarStatus(index, "CONCLUIDO"); }

  // Cálculo dinâmico da Meta do Dia com base nas ordens
  const totalMetaUnidades = orders.reduce((acc, o) => acc + (Number(o.total) || 0), 0);
  const totalConcluidasUnidades = orders.reduce((acc, o) => acc + (Number(o.done) || 0), 0);
  const porcentagemMeta =
    totalMetaUnidades > 0
      ? Math.min(100, Math.round((totalConcluidasUnidades / totalMetaUnidades) * 100))
      : 0;

  return (
    <div className="production-page">
      <Sidebar paginaAtiva="Produção" />
      <Header nomeIndustria="Sweet Sunset" />

      <main>
        {/* título + botão */}
        <section className="title-row">
          <div>
            <h1 className="page-title">Produção</h1>
            <p className="page-lead">
              Planejamento e acompanhamento das ordens de produção de hoje.
            </p>
          </div>
          <button
            type="button"
            className="btnnovaordem"
            onClick={() => setModalNovaOrdemAberto(true)}
          >
            Nova ordem
          </button>
        </section>

        {/* cards resumo */}
        <section className="metrics">
          <article className="metric">
            <div className="metric-label">META DO DIA</div>
            <div className="metric-number">
              {totalMetaUnidades.toLocaleString("pt-BR")} un
            </div>
            <div className="mini-track">
              <span style={{ width: `${porcentagemMeta}%` }} />
            </div>
            <div className="metric-text complete-rate">
              {porcentagemMeta}% concluído ({totalConcluidasUnidades.toLocaleString("pt-BR")}/{totalMetaUnidades.toLocaleString("pt-BR")} un)
            </div>
          </article>

          <article className="metric">
            <div className="metric-label">ORDENS ATIVAS</div>
            <div className="metric-number wine">{orders.length}</div>
            <div className="metric-text">
              {orders.filter((o) => o.kind === "progressing").length} em andamento ·{" "}
              {orders.filter((o) => o.kind === "queued").length} na fila ·{" "}
              {orders.filter((o) => o.kind === "finished").length} concluída
            </div>
          </article>

          <article className="metric">
            <div className="metric-label">PERDAS HOJE</div>
            <div className="metric-number">—</div>
            <div className="metric-text">Sem dados de perdas</div>
          </article>
        </section>

        {/* fila de produção */}
        <section className="queue">
          <h2>Fila de produção</h2>
          <div className="orders">
            {orders.map((order, index) => {
              const percent = order.total > 0 ? Math.round((order.done / order.total) * 100) : 0;
              return (
                <article
                  className="order"
                  key={order.id}
                  onClick={() => abrirDetalhesOrdem(order)}
                  style={{ cursor: "pointer" }}
                >
                  <div className="order-main">
                    <div>
                      <h3>{order.name}</h3>
                      <div className="team">
                        {order.team} · {order.total} unidades
                      </div>
                    </div>
                    <span className={`status ${order.kind}`}>{order.status}</span>
                  </div>

                  <div className="progress">
                    <span style={{ width: `${percent}%` }} />
                  </div>

                  <div className="details">
                    <span className="time">{order.time}</span>
                    <span>{order.done} / {order.total} ({percent}%)</span>
                  </div>

                  {order.kind === "progressing" && (
                    <button
                      className="action complete"
                      onClick={(e) => {
                        e.stopPropagation();
                        finishOrder(index);
                      }}
                    >
                      Concluir lote
                    </button>
                  )}
                  {order.kind === "queued" && (
                    <button
                      className="action start"
                      onClick={(e) => {
                        e.stopPropagation();
                        startOrder(index);
                      }}
                    >
                      Iniciar
                    </button>
                  )}
                </article>
              );
            })}
          </div>
        </section>
      </main>

      {/* POP-UP 1: REGISTRAR NOVA ORDEM */}
      {modalNovaOrdemAberto && (
        <div className="modalOverlay">
          <div className="modalConteudo" style={{ maxWidth: "620px" }}>
            <div className="modalCabecalho">
              <h2>Registrar nova ordem</h2>
              <button
                type="button"
                className="botaoFecharModal"
                onClick={() => setModalNovaOrdemAberto(false)}
              >
                &times;
              </button>
            </div>
            <div className="modalCorpo">
              <form className="formRegistrarProducao" onSubmit={handleSubmitNovaOrdem}>
                <div className="cardFormProducao">
                  <label className="campoNomeProducao">
                    <span>
                      Nome do produto a ser produzido <b>*</b>
                    </span>
                    <input
                      type="text"
                      name="nome"
                      placeholder="Escreva aqui o nome..."
                      value={form.nome}
                      onChange={handleChange}
                      required
                    />
                  </label>

                  <div className="linhaDuplaProducao">
                    <label className="campoQuantidadeProducao">
                      <span>
                        Quantidade a ser produzido (unidade) <b>*</b>
                      </span>
                      <input
                        type="number"
                        min="1"
                        name="quantidade"
                        placeholder="00"
                        value={form.quantidade}
                        onChange={handleChange}
                        required
                      />
                    </label>

                    <label className="campoPrazoProducao">
                      <span>
                        Prazo <b>*</b>
                      </span>
                      <input
                        type="date"
                        name="prazo"
                        value={form.prazo}
                        onChange={handleChange}
                        required
                      />
                    </label>
                  </div>
                </div>

                <div className="acoesFormProducao">
                  <button
                    type="button"
                    className="botaoCancelar"
                    onClick={() => setModalNovaOrdemAberto(false)}
                  >
                    Cancelar
                  </button>
                  <button type="submit" className="botaoRegistrar">
                    Registrar
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* POP-UP 2: DETALHES DA ORDEM */}
      {modalDetalhesOrdemAberto && ordemSelecionada && (
        <div className="modalOverlay">
          <div className="modalConteudo" style={{ maxWidth: "600px" }}>
            <div className="modalCabecalho">
              <h2>Detalhes da ordem</h2>
              <button
                type="button"
                className="botaoFecharModal"
                onClick={() => setModalDetalhesOrdemAberto(false)}
              >
                &times;
              </button>
            </div>
            <div className="modalCorpo">
              <div className="formRegistrarProducao">
                <div className="cardFormProducao">
                  <label className="campoNomeProducao">
                    <span>Nome do produto a ser produzido</span>
                    <input
                      type="text"
                      value={ordemSelecionada.name}
                      readOnly={!editandoOrdem}
                      onChange={(e) =>
                        setOrdemSelecionada({ ...ordemSelecionada, name: e.target.value })
                      }
                    />
                  </label>

                  <div className="linhaDuplaProducao">
                    <label className="campoQuantidadeProducao">
                      <span>Quantidade a ser produzido (unidade)</span>
                      <input
                        type="number"
                        value={ordemSelecionada.total}
                        readOnly={!editandoOrdem}
                        onChange={(e) =>
                          setOrdemSelecionada({
                            ...ordemSelecionada,
                            total: parseInt(e.target.value, 10) || 0,
                          })
                        }
                      />
                    </label>

                    <label className="campoPrazoProducao">
                      <span>Prazo</span>
                      <input
                        type="date"
                        value={ordemSelecionada.prazo || ""}
                        readOnly={!editandoOrdem}
                        onChange={(e) =>
                          setOrdemSelecionada({ ...ordemSelecionada, prazo: e.target.value })
                        }
                      />
                    </label>
                  </div>
                </div>

                <div className="acoesFormProducao" style={{ justifyContent: "center" }}>
                  <button
                    type="button"
                    className="botaoRegistrar"
                    style={{ borderRadius: "999px" }}
                    onClick={solicitarExclusaoOrdem}
                  >
                    Excluir
                  </button>

                  <button
                    type="button"
                    className="botaoRegistrar"
                    style={{ borderRadius: "999px" }}
                    onClick={() => {
                      if (editandoOrdem) {
                        salvarEdicaoOrdem();
                      } else {
                        setEditandoOrdem(true);
                      }
                    }}
                  >
                    {editandoOrdem ? "Salvar" : "Editar"}
                  </button>

                  <button
                    type="button"
                    className="botaoCancelar"
                    style={{ borderRadius: "999px" }}
                    onClick={() => setModalDetalhesOrdemAberto(false)}
                  >
                    Voltar
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* POP-UP 3: CONFIRMAR EXCLUSÃO DA ORDEM */}
      {modalConfirmarExclusaoAberto && ordemSelecionada && (
        <div className="modalOverlay">
          <div className="modalConteudo" style={{ maxWidth: "460px" }}>
            <div className="modalCabecalho" style={{ borderBottom: "none", marginBottom: 0, paddingBottom: 0 }}>
              <span />
              <button
                type="button"
                className="botaoFecharModal"
                onClick={() => {
                  setModalConfirmarExclusaoAberto(false);
                  setModalDetalhesOrdemAberto(true);
                }}
              >
                &times;
              </button>
            </div>

            <div className="conteudoConfirmacaoExclusao">
              <div className="iconeAlertaExclusao">
                <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path
                    d="M12 9v4m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>

              <h3 className="tituloConfirmacaoExclusao">Excluir ordem de produção?</h3>

              <p className="textoConfirmacaoExclusao">
                Tem certeza de que deseja excluir a ordem{" "}
                <strong>{ordemSelecionada.name}</strong>?
              </p>

              <p className="subtextoConfirmacaoExclusao">
                Esta ação não poderá ser desfeita e o lote será removido da fila.
              </p>

              <div className="acoesConfirmacao">
                <button
                  type="button"
                  className="botaoCancelarExclusao"
                  onClick={() => {
                    setModalConfirmarExclusaoAberto(false);
                    setModalDetalhesOrdemAberto(true);
                  }}
                >
                  Cancelar
                </button>

                <button
                  type="button"
                  className="botaoConfirmarExclusao"
                  onClick={confirmarExclusaoOrdem}
                >
                  Sim, excluir
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}