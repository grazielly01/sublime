import { useState, useEffect } from "react";
import "./pedidos.css";
import "./registrarPedido.css";
import "./detalhesPedido.css";
import "./apagarPedido.css";
import Input from "../../componentes/Input/Input.jsx";
import Button from "../../componentes/Button/Button.jsx";
import Sidebar from "../../componentes/Sidebar/Sidebar.jsx";
import Header from "../../componentes/Header/Header.jsx";
import Select from "../../componentes/Select/Select.jsx";
import { fetchAutenticado,  API_URL } from "../../services/api.js";



async function requisicao(caminho, metodo = "GET", dados) {
  const resposta = await fetchAutenticado(`${API_URL}${caminho}`, {
    method: metodo,
    ...(dados === undefined ? {} : dados instanceof FormData ? { body: dados } : {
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

const API_PEDIDOS = "/pedidos";

async function baixarComprovante(e, id) {
  e.preventDefault();
  try {
    const resposta = await fetchAutenticado(`${API_URL}${API_PEDIDOS}/${encodeURIComponent(id)}/comprovante`);
    if (!resposta.ok) throw new Error("Não foi possível baixar o comprovante.");
    const blob = await resposta.blob();
    const ext = { "application/pdf": "pdf", "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" }[blob.type] || "bin";
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `comprovante-pedido-${id}.${ext}`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch (erro) { alert(erro.message); }
}

// A data continua em ISO para o banco. Só o texto do card muda para o padrão brasileiro.
function formatarPrazoBR(valor) {
  const data = String(valor || "").slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(data) ? data.split("-").reverse().join("/") : "A definir";
}

function moedaPedido(valor) {
  return valor == null ? "Não informado" : Number(valor).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

const novaLinha = () => ({ idProduto: "", quantidade: "1" });
const MAX_COMPROVANTE = 10 * 1024 * 1024;
const TIPOS_COMPROVANTE = ["application/pdf", "image/png", "image/jpeg", "image/webp"];

// Reutiliza a mesma seleção de produtos nos modais de cadastro e de edição.
function ItensPedido({ itens, produtos, onChange, disabled = false, carregando = false, erro = "" }) {
  const mudar = (index, valores) => onChange(itens.map((item, pos) => pos === index ? { ...item, ...valores } : item));
  return (
    <div className="itensPedidoFormulario">
      <label className="rotuloItensPedido">Produtos do pedido</label>
      {carregando && !disabled && <p className="infoPedido">Carregando produtos...</p>}
      {erro && !disabled && <p className="infoPedido">{erro}</p>}
      {itens.map((item, index) => {
        // Se o produto foi excluído do catálogo ou é antigo, o nome salvo no pedido continua aparecendo.
        const catalogado = produtos.some(p => String(p.id_produto) === String(item.idProduto));
        const historico = item.idItem != null && (!catalogado || item.custoUnitario == null || item.precoUnitario == null);
        const valorSelect = historico ? `historico-${item.idItem}` : String(item.idProduto ?? "");
        return (
          <div className="linhaItemPedido" key={index}>
            <div className="campoRegistrar">
              <label htmlFor={`produtoPedido-${index}`}>Produto</label>
              {disabled ? (
                <input value={item.nome || ""} disabled readOnly />
              ) : (
                <select id={`produtoPedido-${index}`} value={valorSelect} required
                  onChange={e => mudar(index, { idProduto: e.target.value, idItem: null, nome: "", custoUnitario: null, precoUnitario: null })}>
                  <option value="">Selecione um produto</option>
                  {historico && <option value={valorSelect}>{item.nome} (registro anterior)</option>}
                  {produtos.map(produto => (
                    <option key={produto.id_produto} value={produto.id_produto}>{produto.nome_produto || `Produto #${produto.id_produto}`}</option>
                  ))}
                </select>
              )}
            </div>
            <div className="campoRegistrar">
              <label htmlFor={`quantidadePedido-${index}`}>Quantidade</label>
              <input id={`quantidadePedido-${index}`} type="number" min="1" max="2147483647" step="1" required
                value={item.quantidade} disabled={disabled} onChange={e => mudar(index, { quantidade: e.target.value })} />
            </div>
            {!disabled && <button type="button" className="botaoItemPedido" disabled={itens.length === 1}
              onClick={() => onChange(itens.filter((_, pos) => pos !== index))}>Remover</button>}
          </div>
        );
      })}
      {!disabled && <button type="button" className="botaoItemPedido" disabled={itens.length >= 100}
        onClick={() => onChange([...itens, novaLinha()])}>+ Adicionar produto</button>}
    </div>
  );
}

function itensParaEnvio(itens) {
  return itens.map(item => ({
    ...(item.idItem != null ? { idItem: item.idItem } : { idProduto: Number(item.idProduto) }),
    quantidade: Number(item.quantidade)
  }));
}

function Pedidos() {
  const [pedidos, setPedidos] = useState([]);
  const [filtroAtivo, setFiltroAtivo] = useState("TODOS");
  const [produtos, setProdutos] = useState([]);
  const [carregandoProdutos, setCarregandoProdutos] = useState(false);
  const [erroProdutos, setErroProdutos] = useState("");
  const [comprovante, setComprovante] = useState(null);
  const [salvando, setSalvando] = useState(false);
  const [itensAlterados, setItensAlterados] = useState(false);

  // Estado do pop-up Registrar Novo Pedido
  const [modalNovoPedidoAberto, setModalNovoPedidoAberto] = useState(false);
  const [novoPedidoForm, setNovoPedidoForm] = useState({
    cliente: "",
    status: "Aguardando",
    prazo: "",
    itens: [novaLinha()],
    descricao: "",
  });

  // Estados do pop-up Detalhes do Pedido
  const [modalDetalhesAberto, setModalDetalhesAberto] = useState(false);
  const [pedidoSelecionado, setPedidoSelecionado] = useState(null);
  const [editandoPedido, setEditandoPedido] = useState(false);

  // Estado do pop-up Confirmar Exclusão do Pedido
  const [modalConfirmarExclusaoAberto, setModalConfirmarExclusaoAberto] = useState(false);

  const opcoesFiltro = [
    { label: "Todos", value: "TODOS" },
    { label: "Aguardando", value: "AGUARDANDO" },
    { label: "Em produção", value: "EM_PRODUCAO" },
    { label: "Pronto", value: "PRONTO" },
    { label: "Entregue", value: "ENTREGUE" },
    { label: "Cancelado", value: "CANCELADO" },
  ];

  const carregarPedidos = async (status) => {
    try {
      const resultado = await requisicao(API_PEDIDOS);
      const lista = Array.isArray(resultado) ? resultado : resultado.data;
      if (!Array.isArray(lista)) throw new Error("Resposta de pedidos inválida.");
      setPedidos(status && status !== "TODOS" ? lista.filter((p) => p.status === status) : lista);
      window.dispatchEvent(new Event("sweet-sunset-pedidos-atualizados"));
    } catch (error) {
      console.error(error);
      alert(error.message);
    }
  };

  useEffect(() => {
    carregarPedidos(filtroAtivo);
  }, [filtroAtivo]);

  // Busca o catálogo ao abrir um modal, para que novos produtos já apareçam no select.
  const carregarProdutos = async () => {
    setCarregandoProdutos(true);
    setErroProdutos("");
    try {
      const resultado = await requisicao("/produtos");
      const lista = Array.isArray(resultado) ? resultado : resultado.data;
      if (!Array.isArray(lista)) throw new Error("Resposta de produtos inválida.");
      setProdutos(lista);
    } catch (error) {
      setErroProdutos(error.message);
      setProdutos([]);
    } finally { setCarregandoProdutos(false); }
  };

  const abrirNovoPedido = () => {
    setModalNovoPedidoAberto(true);
    carregarProdutos();
  };

  const fecharNovoPedido = () => {
    if (salvando) return;
    setModalNovoPedidoAberto(false);
    setComprovante(null);
  };

  const selecionarComprovante = (e) => {
    const arquivo = e.target.files?.[0] || null;
    if (arquivo && (!TIPOS_COMPROVANTE.includes(arquivo.type) || arquivo.size > MAX_COMPROVANTE || arquivo.size === 0)) {
      alert("Selecione um PDF, JPG, JPEG, PNG ou WebP de até 10 MB.");
      e.target.value = "";
      setComprovante(null);
      return;
    }
    setComprovante(arquivo);
  };

  const mapearCodigoStatus = (statusTexto) => {
    const mapa = {
      "Aguardando": "AGUARDANDO",
      "Em produção": "EM_PRODUCAO",
      "Pronto": "PRONTO",
      "Entregue": "ENTREGUE",
      "Cancelado": "CANCELADO",
    };
    return mapa[statusTexto] || "AGUARDANDO";
  };

  const mapearTextoStatus = (codigoStatus) => {
    const mapa = {
      AGUARDANDO: "Aguardando",
      EM_PRODUCAO: "Em produção",
      PRONTO: "Pronto",
      ENTREGUE: "Entregue",
      CANCELADO: "Cancelado",
    };
    return mapa[codigoStatus] || "Aguardando";
  };

  const formatarStatus = (status) => {
    switch (status) {
      case "EM_PRODUCAO":
        return { classe: "producao", texto: "Em produção" };
      case "AGUARDANDO":
        return { classe: "aguardando", texto: "Aguardando" };
      case "PRONTO":
        return { classe: "pronto", texto: "Pronto" };
      case "ENTREGUE":
        return { classe: "entregue", texto: "Entregue" };
      case "CANCELADO":
        return { classe: "cancelado", texto: "Cancelado" };
      default:
        return { classe: "aguardando", texto: status };
    }
  };

  const abrirDetalhesPedido = (pedido) => {
    setPedidoSelecionado({
      id: pedido.id,
      cliente: pedido.cliente || pedido.estabelecimento || "",
      status: mapearTextoStatus(pedido.status),
      prazo: pedido.prazo || (pedido.entrega === "A definir" ? "" : pedido.entrega || ""),
      quantidade: String(pedido.itensCount || pedido.itens || "1"),
      descricao: pedido.descricao || "",
      itens: (pedido.itens || []).map(item => ({ ...item, quantidade: String(item.quantidade) })),
      temComprovante: pedido.temComprovante,
      custoTotal: pedido.custoTotal, valorTotal: pedido.valorTotal, lucroTotal: pedido.lucroTotal,
    });
    setItensAlterados(false);
    carregarProdutos();
    setEditandoPedido(false);
    setModalDetalhesAberto(true);
  };

  const salvarEdicaoPedido = async () => {
    if (!pedidoSelecionado || salvando) return;
    setSalvando(true);
    try {
      await requisicao(`${API_PEDIDOS}/${encodeURIComponent(pedidoSelecionado.id)}`, "PUT", {
        cliente: pedidoSelecionado.cliente.trim(),
        status: mapearCodigoStatus(pedidoSelecionado.status),
        ...(pedidoSelecionado.itens.length
          ? (itensAlterados ? { itens: itensParaEnvio(pedidoSelecionado.itens) } : {})
          : { itensCount: Number(pedidoSelecionado.quantidade) }),
        entrega: pedidoSelecionado.prazo || null,
        descricao: pedidoSelecionado.descricao,
      });
      setEditandoPedido(false);
      setModalDetalhesAberto(false);
      await carregarPedidos(filtroAtivo);
    } catch (error) { alert(error.message); }
    finally { setSalvando(false); }
  };

  const solicitarExclusaoPedido = () => {
    setModalDetalhesAberto(false);
    setModalConfirmarExclusaoAberto(true);
  };

  const confirmarExclusaoPedido = async () => {
    if (!pedidoSelecionado) return;
    try {
      await requisicao(`${API_PEDIDOS}/${encodeURIComponent(pedidoSelecionado.id)}`, "DELETE");
      setModalConfirmarExclusaoAberto(false);
      setPedidoSelecionado(null);
      await carregarPedidos(filtroAtivo);
    } catch (error) { alert(error.message); }
  };

  const handleRegistrarPedido = async (e) => {
    e.preventDefault();
    if (salvando) return;
    setSalvando(true);
    try {
      const dados = {
        cliente: novoPedidoForm.cliente.trim(),
        status: mapearCodigoStatus(novoPedidoForm.status),
        itens: itensParaEnvio(novoPedidoForm.itens),
        entrega: novoPedidoForm.prazo || null,
        descricao: novoPedidoForm.descricao,
      };
      // Se houver arquivo, envia os dados e o comprovante juntos. O navegador define o Content-Type.
      let corpo = dados;
      if (comprovante) {
        corpo = new FormData();
        corpo.append("dados", JSON.stringify(dados));
        corpo.append("comprovante", comprovante);
      }
      await requisicao(API_PEDIDOS, "POST", corpo);
      setNovoPedidoForm({ cliente: "", status: "Aguardando", prazo: "", itens: [novaLinha()], descricao: "" });
      setComprovante(null);
      setModalNovoPedidoAberto(false);
      await carregarPedidos(filtroAtivo);
    } catch (error) { alert(error.message); }
    finally { setSalvando(false); }
  };

  return (
    <div className="tudoPedidos">
      <Sidebar paginaAtiva="Pedidos" />

      <div className="tudoMenosSidebar">
        <Header />

        <div className="conteudoPedidos conteudoPedidos2">
          {/* Topo da página */}
          <div className="topoPedidos">
            <div>
              <h1 className="tituloPedidos">Pedidos</h1>
              <p className="subtituloPedidos">
                Pedidos de padarias, mercados e lojas — controle de status e prazo.
              </p>
            </div>
          </div>

          {/* Abas de Filtros com onClick funcional */}
          <div className="filtrosPedidosEButton">
            <div className="filtrosContainer" style={{ display: "flex", gap: "8px" }}>
              {opcoesFiltro.map((opcao) => (
                <div
                  key={opcao.value}
                  className={`filtroPedido ${filtroAtivo === opcao.value ? "ativo" : ""}`}
                  onClick={() => setFiltroAtivo(opcao.value)}
                  style={{ cursor: "pointer" }}
                >
                  {opcao.label}
                </div>
              ))}
            </div>

            <div
              className="botaoNovoPedido"
              onClick={abrirNovoPedido}
            >
              <Button id="buttonNovoPedido" texto="+ Novo pedido" />
            </div>
          </div>

          {/* Grade de Cards alimentada dinamicamente pelo Backend */}
          <div className="listaPedidos">
            {pedidos.length === 0 ? (
              <p style={{ marginTop: "20px" }}>Nenhum pedido encontrado para este status.</p>
            ) : (
              pedidos.map((pedido) => {
                const infoStatus = formatarStatus(pedido.status);

                return (
                  <div className="cardPedido" key={pedido.id}>
                    {/* Badge de status */}
                    <div className="topoCardPedido">
                      <span className={`statusPedido ${infoStatus.classe}`}>
                        {infoStatus.texto}
                      </span>
                    </div>

                    <h2 className="nomeEstabelecimento">
                      {pedido.cliente || pedido.estabelecimento}
                    </h2>

                    <p className="infoPedido">
                      {pedido.itensCount ? `${pedido.itensCount} itens` : pedido.itens} ·{" "}
                      {formatarPrazoBR(pedido.entrega)}
                    </p>

                    {/* Mostra os produtos e as quantidades gravadas neste pedido. */}
                    {!!pedido.itens?.length && (
                      <ul className="listaItensCardPedido">
                        {pedido.itens.map(item => <li key={item.idItem}>{item.nome} — {item.quantidade} un.</li>)}
                      </ul>
                    )}
                    <div className="rodapeCardPedido">
                      <div className="valoresCardPedido">
                        <div><span>Custo do pedido</span><p className="valorPedido">{moedaPedido(pedido.custoTotal)}</p></div>
                        <div><span>Valor da venda</span><p className="valorPedido">{moedaPedido(pedido.valorTotal)}</p></div>
                        <div><span>Lucro do pedido</span><p className="valorPedido">{moedaPedido(pedido.lucroTotal)}</p></div>
                      </div>

                      <div
                        className="botaoDetalhes"
                        onClick={() => abrirDetalhesPedido(pedido)}
                      >
                        <Button texto="Detalhes" />
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* =====================================================
         POP-UP 1: DETALHES DO PEDIDO
      ===================================================== */}
      {modalDetalhesAberto && pedidoSelecionado && (
        <div className="modalOverlay">
          <div className="modalConteudo modalItensPedido" style={{ maxWidth: "820px" }}>
            <div className="modalCabecalho">
              <h2>Detalhes do pedido</h2>
              <button
                type="button"
                className="botaoFecharModal"
                onClick={() => setModalDetalhesAberto(false)}
              >
                &times;
              </button>
            </div>

            <div className="modalCorpo">
              <div className="formDetalhesPedidoModal">
                <div className="linhaDetalhes1">
                  <div className="campoDetalhe campoCliente">
                    <label>Cliente</label>
                    <Input
                      value={pedidoSelecionado.cliente}
                      disabled={!editandoPedido}
                      required={false}
                      onChange={(e) =>
                        setPedidoSelecionado({
                          ...pedidoSelecionado,
                          cliente: e.target.value,
                        })
                      }
                    />
                  </div>

                  <div className="campoDetalhe campoStatus">
                    <label>Status</label>
                    <Select
                      id="selectStatusDetalhesPedido"
                      value={pedidoSelecionado.status}
                      disabled={!editandoPedido}
                      required={false}
                      onChange={(e) =>
                        setPedidoSelecionado({
                          ...pedidoSelecionado,
                          status: e.target.value,
                        })
                      }
                      options={[
                        "Aguardando",
                        "Em produção",
                        "Pronto",
                        "Entregue",
                        "Cancelado",
                      ]}
                    />
                  </div>

                  <div className="campoDetalhe campoPrazo">
                    <label>Prazo</label>
                    <div className="inputComIcone">
                      <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <rect x="3" y="5" width="18" height="16" rx="2" />
                        <path d="M3 10h18M8 3v4M16 3v4" />
                      </svg>
                      <Input
                        id="inputPrazo"
                        type={editandoPedido ? "datetime-local" : "text"}
                        value={editandoPedido
                          ? (pedidoSelecionado.prazo.length === 10 ? `${pedidoSelecionado.prazo}T00:00` : pedidoSelecionado.prazo)
                          : `${formatarPrazoBR(pedidoSelecionado.prazo)}${pedidoSelecionado.prazo.length > 10 ? ` ${pedidoSelecionado.prazo.slice(11, 16)}` : ""}`}
                        disabled={!editandoPedido}
                        required={false}
                        onChange={(e) =>
                          setPedidoSelecionado({
                            ...pedidoSelecionado,
                            prazo: e.target.value,
                          })
                        }
                      />
                    </div>
                  </div>
                </div>

                {pedidoSelecionado.itens.length ? (
                  <>
                    <ItensPedido itens={pedidoSelecionado.itens} produtos={produtos} disabled={!editandoPedido || salvando}
                      carregando={carregandoProdutos} erro={erroProdutos}
                      onChange={itens => {
                        setPedidoSelecionado(prev => ({ ...prev, itens }));
                        setItensAlterados(true);
                      }} />
                    {editandoPedido && pedidoSelecionado.itens.some(i => i.idItem != null && (i.custoUnitario == null || i.precoUnitario == null)) && (
                      <p className="infoPedido">Itens antigos sem preço ou custo: selecione novamente o produto se quiser atualizar a lista de itens. Para editar apenas cliente, prazo ou status, mantenha a lista como está.</p>
                    )}
                  </>
                ) : (
                  <div className="campoDetalhe campoQuantidade">
                    <label>Quantidade a ser entregue</label>
                    <Input value={pedidoSelecionado.quantidade} disabled={!editandoPedido} required={false}
                      onChange={e => setPedidoSelecionado(prev => ({ ...prev, quantidade: e.target.value }))} />
                  </div>
                )}
                <div className="campoDetalhe campoDescricao">
                  <label>Descrição</label>
                  <Input value={pedidoSelecionado.descricao} disabled={!editandoPedido} required={false}
                    onChange={e => setPedidoSelecionado(prev => ({ ...prev, descricao: e.target.value }))} />
                </div>
                <div className="campoDetalhe comprovantePedido">
                  <label>Comprovante de pagamento</label>
                  {pedidoSelecionado.temComprovante ? (
                    <a className="linkComprovantePedido" href="#" onClick={e => baixarComprovante(e, pedidoSelecionado.id)}>
                      Baixar comprovante
                    </a>
                  ) : <p className="infoPedido">Nenhum comprovante anexado.</p>}
                </div>

                <div className="botoesDetalhesPedido">
                  <div className="botaoContorno" onClick={solicitarExclusaoPedido}>
                    <Button type="button" texto="Excluir" />
                  </div>

                  <div
                    onClick={() => {
                      if (editandoPedido) {
                        salvarEdicaoPedido();
                      } else {
                        setEditandoPedido(true);
                      }
                    }}
                  >
                    <Button
                      type="button"
                      disabled={salvando}
                      texto={editandoPedido ? "Salvar" : "Editar"}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================
         POP-UP 2: CONFIRMAR EXCLUSÃO DO PEDIDO
      ===================================================== */}
      {modalConfirmarExclusaoAberto && pedidoSelecionado && (
        <div className="modalOverlay">
          <div className="modalConteudo" style={{ maxWidth: "460px" }}>
            <div
              className="modalCabecalho"
              style={{ borderBottom: "none", marginBottom: 0, paddingBottom: 0 }}
            >
              <span />
              <button
                type="button"
                className="botaoFecharModal"
                onClick={() => {
                  setModalConfirmarExclusaoAberto(false);
                  setModalDetalhesAberto(true);
                }}
              >
                &times;
              </button>
            </div>

            <div className="conteudoConfirmacaoApagarEvento">
              <div className="iconeAlertaApagarEvento">
                <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path
                    d="M3 6h18M8 6V4a2 2 0 012-2h4a2 2 0 012 2v2m3 0v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6h14zM10 11v6M14 11v6"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>

              <h3 className="tituloConfirmacaoApagarEvento">
                Excluir pedido?
              </h3>

              <p className="textoConfirmacaoApagarEvento">
                Tem certeza de que deseja excluir o pedido de{" "}
                <strong>{pedidoSelecionado.cliente}</strong>?
              </p>

              <p className="subtextoConfirmacaoApagarEvento">
                Esta ação não poderá ser desfeita e o pedido será removido do sistema.
              </p>

              <div className="botoesConfirmacaoEvento">
                <button
                  type="button"
                  className="botaoCancelarEvento"
                  onClick={() => {
                    setModalConfirmarExclusaoAberto(false);
                    setModalDetalhesAberto(true);
                  }}
                >
                  Cancelar
                </button>

                <button
                  type="button"
                  className="botaoConfirmarApagarEvento"
                  onClick={confirmarExclusaoPedido}
                >
                  Sim, excluir
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================
         POP-UP 3: REGISTRAR NOVO PEDIDO
      ===================================================== */}
      {modalNovoPedidoAberto && (
        <div className="modalOverlay">
          <div className="modalConteudo modalItensPedido" style={{ maxWidth: "820px" }}>
            <div className="modalCabecalho">
              <h2>Registrar novo pedido</h2>
              <button
                type="button"
                className="botaoFecharModal"
                onClick={fecharNovoPedido}
              >
                &times;
              </button>
            </div>

            <div className="modalCorpo">
              <form className="formRegistrarPedidoModal" onSubmit={handleRegistrarPedido}>
                <div className="linhaPedido1">
                  <div className="campoRegistrar campoCliente">
                    <label>
                      Cliente <span>*</span>
                    </label>
                    <Input
                      placeholder="Escreva aqui o nome do cliente..."
                      required={true}
                      value={novoPedidoForm.cliente}
                      onChange={(e) =>
                        setNovoPedidoForm({ ...novoPedidoForm, cliente: e.target.value })
                      }
                    />
                  </div>

                  <div className="campoRegistrar campoStatus">
                    <label>Status (padrão inicial)</label>
                    <Select
                      id="selectStatusPedido"
                      required={false}
                      value={novoPedidoForm.status}
                      onChange={(e) =>
                        setNovoPedidoForm({ ...novoPedidoForm, status: e.target.value })
                      }
                      options={[
                        "Aguardando",
                        "Em produção",
                        "Pronto",
                        "Entregue",
                        "Cancelado",
                      ]}
                    />
                  </div>

                  <div className="campoRegistrar campoPrazo">
                    <label>
                      Prazo <span>*</span>
                    </label>
                    <div className="inputComIcone">
                      <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <rect x="3" y="5" width="18" height="16" rx="2" />
                        <path d="M3 10h18M8 3v4M16 3v4" />
                      </svg>
                      <input
                        type="datetime-local"
                        id="inputPrazo"
                        required
                        value={novoPedidoForm.prazo}
                        onChange={(e) =>
                          setNovoPedidoForm({ ...novoPedidoForm, prazo: e.target.value })
                        }
                      />
                    </div>
                  </div>
                </div>

                <ItensPedido itens={novoPedidoForm.itens} produtos={produtos}
                  carregando={carregandoProdutos} erro={erroProdutos} disabled={salvando}
                  onChange={itens => setNovoPedidoForm(prev => ({ ...prev, itens }))} />
                <div className="campoRegistrar campoDescricao">
                  <label>Descrição <span>*</span></label>
                  <Input placeholder="Escreva aqui a descrição..." required={true}
                    value={novoPedidoForm.descricao}
                    onChange={e => setNovoPedidoForm(prev => ({ ...prev, descricao: e.target.value }))} />
                </div>

                {/* O comprovante é opcional e não interfere nos cálculos do pedido. */}
                <div className="campoRegistrar comprovantePedido">
                  <label htmlFor="comprovantePedido">Comprovante de pagamento (opcional)</label>
                  <input type="file" id="comprovantePedido" accept=".pdf,.png,.jpg,.jpeg,.webp" onChange={selecionarComprovante} disabled={salvando} />
                  <p className="infoPedido">PDF, PNG, JPG, JPEG ou WebP (máx. 10 MB)</p>
                </div>

                <div className="botoesRegistrarPedido">
                  <div
                    className="botaoContorno"
                    onClick={fecharNovoPedido}
                  >
                    <Button type="button" texto="Cancelar" />
                  </div>
                  <Button type="submit" texto={salvando ? "Registrando..." : "Registrar"} disabled={salvando || carregandoProdutos || !!erroProdutos || !produtos.length} />
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Pedidos;