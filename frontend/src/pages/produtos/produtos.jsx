import { fetchAutenticado, urlDaApi,  API_URL } from "../../services/api.js";
import { useState, useEffect } from "react";
import "./produtos.css";
import "./registrarProduto.css";
import "./detalhesProduto.css";
import Sidebar from "../../componentes/Sidebar/Sidebar.jsx";
import Header from "../../componentes/Header/Header.jsx";
import Select from "../../componentes/Select/Select.jsx";
import Button from "../../componentes/Button/Button.jsx";
import { Link } from "react-router-dom";
import { motion } from "motion/react";

// Cria uma prévia só enquanto a imagem estiver selecionada no formulário.
function useImagemTemporaria(arquivo) {
    const [url, setUrl] = useState(null);
    useEffect(() => {
        if (!arquivo) { setUrl(null); return; }
        const previa = URL.createObjectURL(arquivo);
        setUrl(previa);
        return () => URL.revokeObjectURL(previa);
    }, [arquivo]);
    return url;
}

function ImagemProduto({ url, className, children }) {
    const [imagem, setImagem] = useState(null);
    useEffect(() => {
        setImagem(null);
        if (!url) return;
        if (!urlDaApi(url)) { setImagem({ origem: url, valor: url }); return; }
        const controller = new AbortController();
        let objeto;
        let ativo = true;
        (async () => {
            try {
                const resposta = await fetchAutenticado(url, { signal: controller.signal, cache: "no-store" });
                if (!resposta.ok) throw new Error("Imagem indisponível.");
                const blob = await resposta.blob();
                if (!ativo) return;
                objeto = URL.createObjectURL(blob);
                setImagem({ origem: url, valor: objeto });
            } catch (erro) {
                if (ativo) console.error("Erro ao carregar imagem:", erro.message);
            }
        })();
        return () => { ativo = false; controller.abort(); if (objeto) URL.revokeObjectURL(objeto); };
    }, [url]);
    const valor = imagem?.origem === url ? imagem.valor : null;
    return <div className={className} style={valor ? { backgroundImage: `url(${JSON.stringify(valor)})` } : {}}>{children}</div>;
}

function Produtos() {
    const [produtos, setProdutos] = useState([]);
    const [erro, setErro] = useState("");
    const [carregando, setCarregando] = useState(true);
    const [filtroCategoria, setFiltroCategoria] = useState("");
    const [salvando, setSalvando] = useState(false);
    const API = `${API_URL}/produtos`;

    // Guardamos o arquivo original para enviar ao backend, não o endereço temporário.
    const [imagemNova, setImagemNova] = useState(null);
    const [imagemEdicao, setImagemEdicao] = useState(null);
    const previaNova = useImagemTemporaria(imagemNova);
    const previaEdicao = useImagemTemporaria(imagemEdicao);

    const selecionarImagem = (e, guardarImagem) => {
        const arquivo = e.target.files?.[0];
        if (!arquivo) return;
        if (!["image/jpeg", "image/png"].includes(arquivo.type)) {
            alert("Selecione uma imagem JPG, JPEG ou PNG.");
            e.target.value = "";
            return;
        }
        if (!arquivo.size || arquivo.size > 10 * 1024 * 1024) {
            alert("A imagem deve ter até 10 MB e não pode estar vazia.");
            e.target.value = "";
            return;
        }
        guardarImagem(arquivo);
    };

    // Só usamos multipart quando existe uma foto nova. O JSON antigo continua funcionando.
    const montarRequisicao = (metodo, formulario, arquivo) => {
        const dados = montarPayload(formulario);
        if (!arquivo) return {method: metodo, headers: {"Content-Type": "application/json"}, body: JSON.stringify(dados)};
        const formData = new FormData();
        formData.append("dados", JSON.stringify(dados));
        formData.append("imagem", arquivo);
        // O navegador define o Content-Type e o boundary automaticamente.
        return {method: metodo, body: formData};
    };

    const moeda = (valor) => valor == null ? "" : Number(valor).toLocaleString("pt-BR", {style: "currency", currency: "BRL"});
    const lerMoeda = (valor) => {
        let texto = String(valor ?? "").replace(/R\$/g, "").replace(/\s/g, "");
        if (texto.includes(",")) texto = texto.replace(/\./g, "").replace(",", ".");
        const numero = Number(texto);
        if (!texto || !/^\d+(\.\d{1,2})?$/.test(texto) || !Number.isFinite(numero) || numero < 0) throw new Error("Informe um custo e um preço válidos.");
        return numero;
    };
    const formatar = (p) => ({
        id: p.id_produto, nome: p.nome_produto || "", categoria: p.categ_produto || "Outros",
        descricao: p.descricao_produto || "", receita: p.receita_produto || "",
        custo: moeda(p.custo_unit_produto), venda: moeda(p.preco_unit_produto),
        margem: p.margem_lucro_produto == null ? "—" : `${Number(p.margem_lucro_produto).toLocaleString("pt-BR", {maximumFractionDigits: 2})}%`,
        // As imagens novas vêm da API; os endereços antigos continuam valendo.
        imagem: p.imagem_produto === `/produtos/${p.id_produto}/imagem`
            ? `${API}/${p.id_produto}/imagem?v=${Date.now()}`
            : p.imagem_produto || null
    });
    const requisicao = async (url, options) => {
        const res = await fetchAutenticado(url, options);
        const dados = await res.json().catch(() => null);
        if (!res.ok) throw new Error(dados?.error || dados?.mensagem || `Erro na API (${res.status}).`);
        if (!dados) throw new Error("Resposta inválida da API.");
        return dados;
    };
    const carregarProdutos = async () => {
        setCarregando(true);
        setErro("");
        try {
            const dados = await requisicao(API);
            if (!Array.isArray(dados.data)) throw new Error("Lista de produtos inválida.");
            setProdutos(dados.data.map(formatar));
        } catch (e) { setErro(e.message); }
        finally { setCarregando(false); }
    };
    useEffect(() => { carregarProdutos(); }, []);
    const montarPayload = (form) => {
        const custo = lerMoeda(form.custo);
        const venda = lerMoeda(form.venda);
        if (!form.nome.trim()) throw new Error("Informe o nome do produto.");
        const margem = venda > 0 ? Math.round((venda - custo) / venda * 10000) / 100 : null;
        if (margem != null && Math.abs(margem) > 999.99) throw new Error("Margem fora do limite do banco.");
        return { nome_produto: form.nome.trim(), categ_produto: form.categoria,
            descricao_produto: form.descricao, receita_produto: form.receita,
            custo_unit_produto: custo, preco_unit_produto: venda, margem_lucro_produto: margem };
    };

    // Estados do pop-up Registrar Novo Produto
    const [modalNovoProdutoAberto, setModalNovoProdutoAberto] = useState(false);
    const [novoProdutoForm, setNovoProdutoForm] = useState({
        nome: "",
        categoria: "Doces finos",
        descricao: "",
        receita: "",
        custo: "",
        venda: "",
    });

    // Estados do pop-up Detalhes / Ver Receita do Produto
    const [modalDetalhesAberto, setModalDetalhesAberto] = useState(false);
    const [produtoSelecionado, setProdutoSelecionado] = useState(null);
    const [editandoProduto, setEditandoProduto] = useState(false);

    // Estado do pop-up Confirmar Exclusão do Produto
    const [modalConfirmarExclusaoAberto, setModalConfirmarExclusaoAberto] = useState(false);

    const handleRegistrarProduto = async (e) => {
        e.preventDefault();
        if (salvando) return;
        setSalvando(true);
        try {
            await requisicao(API, montarRequisicao("POST", novoProdutoForm, imagemNova));
            setImagemNova(null);
            setNovoProdutoForm({nome: "", categoria: "Doces finos", descricao: "", receita: "", custo: "", venda: ""});
            setModalNovoProdutoAberto(false);
            await carregarProdutos();
        } catch (e) { alert(e.message); }
        finally { setSalvando(false); }
    };

    const abrirDetalhesProduto = (produto) => {
        setImagemEdicao(null);
        setProdutoSelecionado({
            id: produto.id,
            nome: produto.nome,
            categoria: produto.categoria,
            descricao: produto.descricao || "",
            receita: produto.receita || "",
            custo: produto.custo,
            venda: produto.venda,
            imagem: produto.imagem,
        });
        setEditandoProduto(false);
        setModalDetalhesAberto(true);
    };

    const salvarEdicaoProduto = async () => {
        if (!produtoSelecionado || salvando) return;
        setSalvando(true);
        try {
            const dados = await requisicao(`${API}/${produtoSelecionado.id}`, montarRequisicao("PUT", produtoSelecionado, imagemEdicao));
            setImagemEdicao(null);
            setProdutoSelecionado(formatar(dados.data));
            setEditandoProduto(false);
            await carregarProdutos();
        } catch (e) { alert(e.message); }
        finally { setSalvando(false); }
    };

    // Abre o pop-up de confirmação de exclusão mantendo o padrão visual
    const solicitarExclusaoProduto = () => {
        setModalDetalhesAberto(false);
        setModalConfirmarExclusaoAberto(true);
    };

    // Remove o produto definitivamente da lista
    const confirmarExclusaoProduto = async () => {
        if (!produtoSelecionado || salvando) return;
        setSalvando(true);
        try {
            await requisicao(`${API}/${produtoSelecionado.id}`, {method: "DELETE"});
            setModalConfirmarExclusaoAberto(false);
            setProdutoSelecionado(null);
            await carregarProdutos();
        } catch (e) { alert(e.message); }
        finally { setSalvando(false); }
    };

    return(
       <div className="pagina-produtos tudoProdutos">
            <Sidebar paginaAtiva="Produtos" />

            <div className="tudoMenosSidebar">
                <Header />

                <div className="conteudoProdutos conteudoProdutos2">

                    {/*linha de cima: título + subtítulo*/}
                    <div className="topoProdutos">
                        <div>
                            <h1 className="tituloProdutos">Produtos</h1>
                            <p className="subtituloProdutos">Cadastro de receitas com cálculo automático de custo e margem.</p>
                        </div>
                    </div>

                    {/*select de filtro de categoria e o botão "+ Novo produto"*/}
                    <div className="barraFiltroProdutos">
                        <div className="filtroCategoria">
                            <Select id="selectCategoriaProdutos" required={false} value={filtroCategoria} onChange={(e) => setFiltroCategoria(e.target.value)} options={[
                                "Todos",
                                "Doces finos",
                                "Bolos",
                                "Tortas",
                                "Sazonais",
                                "Mousses e cremosos",
                                "Pavês e gelados",
                                "Cupcakes",
                                "Cookies/biscoitos",
                                "Brownies",
                                "Cheesecakes",
                                "Doces de pote",
                                "Trufas/bombons",
                                "Brigadeiros/enrolados",
                                "Macarons",
                                "Donuts",
                                "Muffins",
                                "Pudins",
                                "Pães de mel",
                                "Rocamboles",
                                "Kits festa",
                                "Lançamentos",
                                "Edição limitada",
                                "Linha premium",
                                "Congelados",
                                "Outros" ]} />
                        </div>
                        
                        <div onClick={() => { setImagemNova(null); setModalNovoProdutoAberto(true); }} className="botaoNovoProduto"> 
                            <Button texto="+ Novo produto" />
                        </div>
                    </div>

                    {/*quadradinhos com os produtos*/}
                    <div className="listaProdutos">
                        {carregando && <p>Carregando produtos...</p>}
                        {erro && <p>{erro}</p>}
                        {!carregando && !erro && produtos.length === 0 && <p>Nenhum produto cadastrado.</p>}
                        {!carregando && !erro && produtos.filter(p => !filtroCategoria || filtroCategoria === "Todos" || p.categoria === filtroCategoria).map((produto) => (
                            <div className="cardProduto" key={produto.id}>
                                <ImagemProduto className="imagemProduto" url={produto.imagem}>
                                    <span className="tarjaCategoria">{produto.categoria}</span>
                                </ImagemProduto>

                                <div className="infoProduto">
                                    <h2 className="nomeProduto">{produto.nome}</h2>
                                    <p className="qtdIngredientes">{produto.receita ? "Receita cadastrada" : "Sem receita cadastrada"}</p>

                                    <div className="valoresProduto">
                                        <div className="valorProduto">
                                            <p className="labelValor">Custo</p>
                                            <p className="numeroValor">{produto.custo}</p>
                                        </div>
                                        <div className="valorProduto">
                                            <p className="labelValor">Venda</p>
                                            <p className="numeroValor numeroVenda">{produto.venda}</p>
                                        </div>
                                        <div className="valorProduto">
                                            <p className="labelValor">Margem</p>
                                            <p className="numeroValor">{produto.margem}</p>
                                        </div>
                                    </div>

                                    <div
                                        className="botaoVerReceita"
                                        onClick={() => abrirDetalhesProduto(produto)}
                                    >
                                        <Button texto="Ver receita" />
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            {/* =====================================================
               POP-UP 1: DETALHES / VER RECEITA DO PRODUTO
            ===================================================== */}
            {modalDetalhesAberto && produtoSelecionado && (
                <div className="modalOverlay">
                    <div className="modalConteudo" style={{ maxWidth: "860px" }}>
                        <div className="modalCabecalho">
                            <h2>Detalhes do produto</h2>
                            <button
                                type="button"
                                className="botaoFecharModal"
                                onClick={() => { setImagemEdicao(null); setModalDetalhesAberto(false); }}
                            >
                                &times;
                            </button>
                        </div>

                        <div className="modalCorpo">
                            <div className="formDetalhesProdutosModal">
                                <div className="areaFormularioDetalhesModal">
                                    
                                    {/* Coluna Esquerda */}
                                    <div className="colunaEsquerdaDetalhesModal">
                                        <div className="linhaDetalhesModal">
                                            <div className="campoDetalheModal campoNomeDetalhesModal">
                                                <label>Nome do produto</label>
                                                <input
                                                    type="text"
                                                    value={produtoSelecionado.nome}
                                                    disabled={!editandoProduto}
                                                    onChange={(e) =>
                                                        setProdutoSelecionado({ ...produtoSelecionado, nome: e.target.value })
                                                    }
                                                />
                                            </div>

                                            <div className="campoDetalheModal campoCategoriaDetalhesModal">
                                                <label>Categoria</label>
                                                <select
                                                    id="selectCategoriaDetalhes"
                                                    value={produtoSelecionado.categoria}
                                                    disabled={!editandoProduto}
                                                    onChange={(e) =>
                                                        setProdutoSelecionado({ ...produtoSelecionado, categoria: e.target.value })
                                                    }
                                                >
                                                    {[
                                                        "Doces finos", "Bolos", "Tortas", "Sazonais",
                                                        "Mousses e cremosos", "Pavês e gelados", "Cupcakes",
                                                        "Cookies/biscoitos", "Brownies", "Cheesecakes",
                                                        "Doces de pote", "Trufas/bombons", "Brigadeiros/enrolados",
                                                        "Macarons", "Donuts", "Muffins", "Pudins", "Pães de mel",
                                                        "Rocamboles", "Kits festa", "Lançamentos", "Edição limitada",
                                                        "Linha premium", "Congelados", "Outros"
                                                    ].map((cat) => (
                                                        <option key={cat} value={cat}>{cat}</option>
                                                    ))}
                                                </select>
                                            </div>
                                        </div>

                                        <div className="campoDetalheModal campoDescricaoDetalhesModal">
                                            <label>Descrição</label>
                                            <textarea
                                                value={produtoSelecionado.descricao}
                                                disabled={!editandoProduto}
                                                onChange={(e) =>
                                                    setProdutoSelecionado({ ...produtoSelecionado, descricao: e.target.value })
                                                }
                                            />
                                        </div>

                                        <div className="campoDetalheModal campoReceitaDetalhesModal">
                                            <label>Receita (opcional)</label>
                                            <textarea
                                                value={produtoSelecionado.receita}
                                                disabled={!editandoProduto}
                                                onChange={(e) =>
                                                    setProdutoSelecionado({ ...produtoSelecionado, receita: e.target.value })
                                                }
                                            />
                                        </div>
                                    </div>

                                    {/* Coluna Direita (Imagem Dinâmica) */}
                                    <div className="colunaDireitaDetalhesModal">
                                        <div className="campoDetalheModal campoImagemDetalhesModal">
                                            <label>Registrar imagem (opcional)</label>
                                            
                                            <ImagemProduto className="imagemProdutoDetalhesModal" url={previaEdicao || produtoSelecionado.imagem} />
                                            {editandoProduto && (
                                                <>
                                                    {/* O arquivo novo só substitui a foto antiga quando clicar em Salvar. */}
                                                    <label htmlFor="uploadImagemEdit" className="areaUploadDetalhesEdit">
                                                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                                                            <path d="M12 16V4" />
                                                            <path d="M7 9l5-5 5 5" />
                                                            <path d="M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" />
                                                        </svg>
                                                        <p className="textoUploadDetalhes">{imagemEdicao ? imagemEdicao.name : "Clique para trocar a imagem"}</p>
                                                    </label>
                                                    <input type="file" id="uploadImagemEdit" accept=".jpg,.jpeg,.png" hidden disabled={salvando} onChange={(e) => selecionarImagem(e, setImagemEdicao)} />
                                                </>
                                            )}
                                        </div>

                                        <div className="colunaValoresDetalhesModal">
                                            <div className="campoDetalheModal">
                                                <label>Custo (un.)</label>
                                                <input
                                                    type="text"
                                                    value={produtoSelecionado.custo}
                                                    disabled={!editandoProduto}
                                                    onChange={(e) =>
                                                        setProdutoSelecionado({ ...produtoSelecionado, custo: e.target.value })
                                                    }
                                                />
                                            </div>

                                            <div className="campoDetalheModal">
                                                <label>Valor (un.)</label>
                                                <input
                                                    type="text"
                                                    value={produtoSelecionado.venda}
                                                    disabled={!editandoProduto}
                                                    onChange={(e) =>
                                                        setProdutoSelecionado({ ...produtoSelecionado, venda: e.target.value })
                                                    }
                                                />
                                            </div>
                                        </div>
                                    </div>

                                </div>

                                <div className="botoesDetalhesProdutosModal">
                                    <button
                                        type="button"
                                        className="botaoContornoDetalhesModal"
                                        onClick={solicitarExclusaoProduto}
                                    >
                                        Excluir
                                    </button>
                                    <button
                                        type="button"
                                        className="botaoPreenchidoDetalhesModal" disabled={salvando}
                                        onClick={() => {
                                            if (editandoProduto) {
                                                salvarEdicaoProduto();
                                            } else {
                                                setEditandoProduto(true);
                                            }
                                        }}
                                    >
                                        {editandoProduto ? "Salvar" : "Editar"}
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* =====================================================
               POP-UP 2: CONFIRMAR EXCLUSÃO DO PRODUTO
            ===================================================== */}
            {modalConfirmarExclusaoAberto && produtoSelecionado && (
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
                                Excluir produto?
                            </h3>

                            <p className="textoConfirmacaoApagarEvento">
                                Tem certeza de que deseja excluir o produto{" "}
                                <strong>{produtoSelecionado.nome}</strong>?
                            </p>

                            <p className="subtextoConfirmacaoApagarEvento">
                                Esta ação não poderá ser desfeita e o produto será removido do catálogo.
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
                                    disabled={salvando} onClick={confirmarExclusaoProduto}
                                >
                                    Sim, excluir
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* =====================================================
               POP-UP 3: REGISTRAR NOVO PRODUTO
            ===================================================== */}
            {modalNovoProdutoAberto && (
                <div className="modalOverlay">
                    <div className="modalConteudo" style={{ maxWidth: "860px" }}>
                        <div className="modalCabecalho">
                            <h2>Registrar novo produto</h2>
                            <button
                                type="button"
                                className="botaoFecharModal"
                                onClick={() => { setImagemNova(null); setModalNovoProdutoAberto(false); }}
                            >
                                &times;
                            </button>
                        </div>

                        <div className="modalCorpo">
                            <form className="formRegistrarProdutosModal" onSubmit={handleRegistrarProduto}>
                                <div className="areaFormularioModal">
                                    
                                    {/* Coluna Esquerda */}
                                    <div className="colunaEsquerdaModal">
                                        <div className="linha1Modal">
                                            <div className="campoRegistrarModal campoNomeModal">
                                                <label>Nome do produto <span>*</span></label>
                                                <input
                                                    type="text"
                                                    placeholder="Escreva aqui o nome..."
                                                    required
                                                    value={novoProdutoForm.nome}
                                                    onChange={(e) =>
                                                        setNovoProdutoForm({ ...novoProdutoForm, nome: e.target.value })
                                                    }
                                                />
                                            </div>

                                            <div className="campoRegistrarModal campoCategoriaModal">
                                                <label>Categoria <span>*</span></label>
                                                <select
                                                    id="selectCategoriaRegistrar"
                                                    value={novoProdutoForm.categoria}
                                                    onChange={(e) =>
                                                        setNovoProdutoForm({ ...novoProdutoForm, categoria: e.target.value })
                                                    }
                                                >
                                                    {[
                                                        "Doces finos", "Bolos", "Tortas", "Sazonais",
                                                        "Mousses e cremosos", "Pavês e gelados", "Cupcakes",
                                                        "Cookies/biscoitos", "Brownies", "Cheesecakes",
                                                        "Doces de pote", "Trufas/bombons", "Brigadeiros/enrolados",
                                                        "Macarons", "Donuts", "Muffins", "Pudins", "Pães de mel",
                                                        "Rocamboles", "Kits festa", "Lançamentos", "Edição limitada",
                                                        "Linha premium", "Congelados", "Outros"
                                                    ].map((cat) => (
                                                        <option key={cat} value={cat}>{cat}</option>
                                                    ))}
                                                </select>
                                            </div>
                                        </div>

                                        <div className="campoRegistrarModal campoDescricaoProdutoModal">
                                            <label>Descrição <span>*</span></label>
                                            <textarea
                                                placeholder="Escreva aqui a descrição..."
                                                required
                                                value={novoProdutoForm.descricao}
                                                onChange={(e) =>
                                                    setNovoProdutoForm({ ...novoProdutoForm, descricao: e.target.value })
                                                }
                                            />
                                        </div>

                                        <div className="campoRegistrarModal campoReceitaProdutoModal">
                                            <label>Receita (opcional)</label>
                                            <textarea
                                                placeholder="Escreva aqui a receita..."
                                                value={novoProdutoForm.receita}
                                                onChange={(e) =>
                                                    setNovoProdutoForm({ ...novoProdutoForm, receita: e.target.value })
                                                }
                                            />
                                        </div>
                                    </div>

                                    {/* Coluna Direita */}
                                    <div className="colunaDireitaModal">
                                        <div className="campoRegistrarModal campoImagemModal">
                                            <label>Registrar imagem (opcional)</label>
                                            <label htmlFor="uploadImagemProdutoModal" className="areaUploadModal">
                                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                                                    <path d="M12 16V4" />
                                                    <path d="M7 9l5-5 5 5" />
                                                    <path d="M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" />
                                                </svg>
                                                <p className="textoUploadModal">{imagemNova ? imagemNova.name : "Clique aqui para anexar"}</p>
                                                <p className="textoUploadPequenoModal">JPG, JPEG ou PNG (máx. 10MB)</p>
                                            </label>
                                            {/* Abre o seletor de arquivos do computador e mostra uma prévia. */}
                                            <input type="file" id="uploadImagemProdutoModal" accept=".jpg,.jpeg,.png" hidden disabled={salvando} onChange={(e) => selecionarImagem(e, setImagemNova)} />
                                            {previaNova && <div className="imagemProdutoDetalhesModal" style={{ backgroundImage: `url(${previaNova})` }} />}
                                        </div>

                                        <div className="colunaValoresModal">
                                            <div className="campoRegistrarModal">
                                                <label>Custo (un.) <span>*</span></label>
                                                <input
                                                    type="text"
                                                    placeholder="0,00"
                                                    required
                                                    value={novoProdutoForm.custo}
                                                    onChange={(e) =>
                                                        setNovoProdutoForm({ ...novoProdutoForm, custo: e.target.value })
                                                    }
                                                />
                                            </div>

                                            <div className="campoRegistrarModal">
                                                <label>Valor (un.) <span>*</span></label>
                                                <input
                                                    type="text"
                                                    placeholder="0,00"
                                                    required
                                                    value={novoProdutoForm.venda}
                                                    onChange={(e) =>
                                                        setNovoProdutoForm({ ...novoProdutoForm, venda: e.target.value })
                                                    }
                                                />
                                            </div>
                                        </div>
                                    </div>

                                </div>

                                <div className="botoesRegistrarProdutosModal">
                                    <button
                                        type="button"
                                        className="botaoContornoModal"
                                        onClick={() => { setImagemNova(null); setModalNovoProdutoAberto(false); }}
                                    >
                                        Cancelar
                                    </button>
                                    <button type="submit" disabled={salvando} className="botaoPreenchidoModal">
                                        Registrar
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                </div>
            )}
       </div>
    );
}

export default Produtos;