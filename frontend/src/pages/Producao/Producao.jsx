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

// Os nomes e quantidades ficam na ordem, mesmo que o pedido seja alterado depois.
const opcoesStatus = [
  { value: "NA_FILA", label: "Aguardando", kind: "queued" },
  { value: "EM_ANDAMENTO", label: "Em produção", kind: "progressing" },
  { value: "CONCLUIDO", label: "Pronto", kind: "finished" },
  { value: "ENTREGUE", label: "Entregue", kind: "delivered" },
  { value: "CANCELADO", label: "Cancelado", kind: "cancelled" },
];
const statusPedido = { AGUARDANDO: "NA_FILA", EM_PRODUCAO: "EM_ANDAMENTO", PRONTO: "CONCLUIDO", ENTREGUE: "ENTREGUE", CANCELADO: "CANCELADO" };
const formularioVazio = () => ({ cliente: "", prazo: "", status: "NA_FILA", itens: [{ nome: "", quantidade: "" }] });

function mapearOrdem(item) {
  const status = opcoesStatus.find(s => s.value === item.status) || opcoesStatus[0];
  return { id: item.id, name: item.produto, cliente: item.cliente || "", itens: item.itens || [{ nome: item.produto, quantidade: item.quantidadeTotal }], total: item.quantidadeTotal, done: item.quantidadeFeita, status: status.label, codigoStatus: status.value, kind: status.kind, prazo: item.prazo || "", time: item.tempoEstimado || "" };
}

// O mesmo formulário serve para registrar e editar, sem duplicar os campos.
function CamposOrdem({ dados, alterar, bloqueado = false }) {
  const mudarItem = (index, campo, valor) => alterar({ ...dados, itens: dados.itens.map((item, i) => i === index ? { ...item, [campo]: valor } : item) });
  return (
    <div className="cardFormProducao">
      <label><span>Nome do cliente <b>*</b></span>
        <input value={dados.cliente} maxLength={80} required readOnly={bloqueado} onChange={e => alterar({ ...dados, cliente: e.target.value })} />
      </label>
      <div className="linhaDuplaProducao">
        <label className="campoPrazoProducao"><span>Data de entrega <b>*</b></span>
          <input type="date" value={dados.prazo} required readOnly={bloqueado} onChange={e => alterar({ ...dados, prazo: e.target.value })} />
        </label>
        <label><span>Status <b>*</b></span>
          <select value={dados.codigoStatus || dados.status} disabled={bloqueado} onChange={e => alterar({ ...dados, status: e.target.value, codigoStatus: e.target.value })}>
            {opcoesStatus.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
        </label>
      </div>
      <div className="itensOrdemProducao">
        {dados.itens.map((item, i) => (
          <div className="linhaItemProducao" key={i}>
            <label><span>Produto {i + 1} <b>*</b></span>
              <input value={item.nome} required maxLength={100} readOnly={bloqueado} placeholder="Nome do produto" onChange={e => mudarItem(i, "nome", e.target.value)} />
            </label>
            <label><span>Quantidade <b>*</b></span>
              <input type="number" min="1" step="1" max="2147483647" value={item.quantidade} required readOnly={bloqueado} onChange={e => mudarItem(i, "quantidade", e.target.value)} />
            </label>
            {!bloqueado && <button type="button" className="action start" disabled={dados.itens.length === 1} onClick={() => alterar({ ...dados, itens: dados.itens.filter((_, j) => j !== i) })}>Remover</button>}
          </div>
        ))}
        {!bloqueado && <button type="button" className="action start" disabled={dados.itens.length >= 200} onClick={() => alterar({ ...dados, itens: [...dados.itens, { nome: "", quantidade: "" }] })}>+ Adicionar produto</button>}
      </div>
    </div>
  );
}

export default function Producao() {
  const [orders, setOrders] = useState([]);

  // Estados do pop-up Registrar Nova Ordem
  const [modalNovaOrdemAberto, setModalNovaOrdemAberto] = useState(false);
  const [form, setForm] = useState(formularioVazio);
  const [pedidos, setPedidos] = useState([]);
  const [pedidoEscolhido, setPedidoEscolhido] = useState("");
  const [erroPedidos, setErroPedidos] = useState("");
  const [entregasPendentes, setEntregasPendentes] = useState(0);
  const [salvando, setSalvando] = useState(false);

  const abrirNovaOrdem = async () => {
    setPedidoEscolhido("");
    setForm(formularioVazio());
    setPedidos([]);
    setErroPedidos("");
    setModalNovaOrdemAberto(true);
    try {
      const resultado = await requisicao("/pedidos");
      const lista = Array.isArray(resultado) ? resultado : resultado.data;
      if (!Array.isArray(lista)) throw new Error("Não foi possível carregar os pedidos.");
      setPedidos(lista);
    } catch (error) { setErroPedidos(error.message); }
  };

  // Só preenche os campos. O pedido original não é alterado.
  const escolherPedido = (id) => {
    setPedidoEscolhido(id);
    if (!id) { setForm(formularioVazio()); return; }
    const pedido = pedidos.find(p => String(p.id) === id);
    if (!pedido) return;
    const itens = Array.isArray(pedido.itens) && pedido.itens.length
      ? pedido.itens.map(i => ({ nome: i.nome || "", quantidade: i.quantidade ?? "" }))
      : [{ nome: pedido.produto || "", quantidade: pedido.itensCount || "" }];
    const prazo = String(pedido.entrega || "");
    setForm({ cliente: pedido.cliente || "", prazo: /^\d{4}-\d{2}-\d{2}/.test(prazo) ? prazo.slice(0, 10) : "", status: statusPedido[pedido.status] || "NA_FILA", itens });
  };

  // Estados do pop-up Detalhes da Ordem
  const [modalDetalhesOrdemAberto, setModalDetalhesOrdemAberto] = useState(false);
  const [ordemSelecionada, setOrdemSelecionada] = useState(null);
  const [editandoOrdem, setEditandoOrdem] = useState(false);

  // Estado do pop-up Confirmar Exclusão
  const [modalConfirmarExclusaoAberto, setModalConfirmarExclusaoAberto] = useState(false);

  const carregarOrdens = async () => {
    try {
      const dados = await requisicao(API_PRODUCAO);
      if (!Array.isArray(dados.fila)) throw new Error("Resposta de produção inválida.");
      const lista = dados.fila.map(mapearOrdem);
      setOrders(lista);
      setEntregasPendentes(dados.kpis?.entregasPendentes ?? 0);
      return lista;
    } catch (error) { alert(error.message); }
  };

  useEffect(() => { carregarOrdens(); }, []);

  const handleSubmitNovaOrdem = async (e) => {
    e.preventDefault();
    if (salvando) return;
    setSalvando(true);
    try {
      await requisicao(API_PRODUCAO, "POST", form);
      setForm(formularioVazio());
      setModalNovaOrdemAberto(false);
      await carregarOrdens();
    } catch (error) { alert(error.message); } finally { setSalvando(false); }
  };

  const abrirDetalhesOrdem = (order) => {
    setOrdemSelecionada({ ...order, itens: order.itens.map(i => ({ ...i })) });
    setEditandoOrdem(false);
    setModalDetalhesOrdemAberto(true);
  };

  const salvarEdicaoOrdem = async () => {
    if (!ordemSelecionada || salvando) return;
    setSalvando(true);
    try {
      await requisicao(`${API_PRODUCAO}/${encodeURIComponent(ordemSelecionada.id)}`, "PUT", { cliente: ordemSelecionada.cliente, itens: ordemSelecionada.itens, prazo: ordemSelecionada.prazo, status: ordemSelecionada.codigoStatus });
      setEditandoOrdem(false);
      setModalDetalhesOrdemAberto(false);
      await carregarOrdens();
    } catch (error) { alert(error.message); } finally { setSalvando(false); }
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
            onClick={abrirNovaOrdem}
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
            <div className="metric-number wine">{orders.filter(o => ["queued", "progressing", "finished"].includes(o.kind)).length}</div>
            <div className="metric-text">
              {orders.filter((o) => o.kind === "progressing").length} em produção ·{" "}
              {orders.filter((o) => o.kind === "queued").length} aguardando ·{" "}
              {orders.filter((o) => o.kind === "finished").length} pronto
            </div>
          </article>

          <article className="metric">
            <div className="metric-label">ENTREGAS PENDENTES</div>
            <div className="metric-number">{entregasPendentes}</div>
            <div className="metric-text">Ordens ativas com entrega prevista até hoje</div>
          </article>
        </section>

        {/* fila de produção */}
        <section className="queue">
          <h2>Fila de produção</h2>
          <div className="orders">
            {orders.length === 0 && <p className="metric-text">Nenhuma ordem de produção cadastrada.</p>}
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
                        {order.cliente || "Cliente não informado"} · {order.total} unidades
                      </div>
                    </div>
                    <span className={`status ${order.kind}`}>{order.status}</span>
                  </div>

                  <div className="itensCardProducao">
                    {order.itens.map((item, i) => <div key={i}>{item.nome} — {item.quantidade} un.</div>)}
                  </div>

                  <div className="progress">
                    <span style={{ width: `${percent}%` }} />
                  </div>

                  <div className="details">
                    <span className="time">{order.time}</span>
                    <span>{order.done} / {order.total} ({percent}%)</span>
                  </div>

                  <button type="button" className="action start botaoDetalhesProducao" onClick={e => { e.stopPropagation(); abrirDetalhesOrdem(order); }}>Ver detalhes</button>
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
                <label>
                  <span>Selecionar pedido (opcional)</span>
                  <select value={pedidoEscolhido} onChange={e => escolherPedido(e.target.value)}>
                    <option value="">Preencher manualmente</option>
                    {pedidos.map(pedido => <option key={pedido.id} value={String(pedido.id)}>#{pedido.id} — {pedido.cliente} ({pedido.entrega})</option>)}
                  </select>
                </label>
                {erroPedidos && <p role="alert">{erroPedidos} Você ainda pode preencher manualmente.</p>}
                <CamposOrdem dados={form} alterar={setForm} />

                <div className="acoesFormProducao">
                  <button
                    type="button"
                    className="botaoCancelar"
                    onClick={() => setModalNovaOrdemAberto(false)}
                  >
                    Cancelar
                  </button>
                  <button type="submit" className="botaoRegistrar" disabled={salvando}>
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
                <CamposOrdem dados={ordemSelecionada} alterar={setOrdemSelecionada} bloqueado={!editandoOrdem} />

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
                    disabled={salvando}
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