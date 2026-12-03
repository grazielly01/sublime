import React, { useState, useEffect } from "react";
import "./dadosConfig.css";
import { requisicaoJson, obterUsuarioSessao, obterToken, salvarSessao } from "../../services/api.js";
import Sidebar from "../../componentes/Sidebar/Sidebar.jsx";
import Header from "../../componentes/Header/Header.jsx";
import { useNavigate } from "react-router-dom";
import { motion } from "motion/react";

function DadosConfig() {
  const navigate = useNavigate();

  // Estados dos dados da indústria
  const [razaoSocial, setRazaoSocial] = useState("");
  const [nomeFantasia, setNomeFantasia] = useState("");
  const [cnpj, setCnpj] = useState("");
  const [inscricaoEstadual, setInscricaoEstadual] = useState("");
  const [inscricaoMunicipal, setInscricaoMunicipal] = useState("");
  const [dataFundacao, setDataFundacao] = useState("");
  const [telefone, setTelefone] = useState("");
  const [email, setEmail] = useState("");

  const [cep, setCep] = useState("");
  const [rua, setRua] = useState("");
  const [numero, setNumero] = useState("");
  const [complemento, setComplemento] = useState("");
  const [bairro, setBairro] = useState("");
  const [cidade, setCidade] = useState("");
  const [estado, setEstado] = useState("");

  // Estados para controlar os modais
  const [modalCadastraisAberto, setModalCadastraisAberto] = useState(false);
  const [modalEnderecoAberto, setModalEnderecoAberto] = useState(false);

  const [carregado, setCarregado] = useState(false);
  const [salvando, setSalvando] = useState(false);

  const preencher = f => {
    setRazaoSocial(f.razao_social_fabrica || "");
    setNomeFantasia(f.nome_fabrica || "");
    setCnpj(f.cnpj_fabrica || "");
    setInscricaoEstadual(f.inscricao_estadual_fabrica || "");
    setInscricaoMunicipal(f.inscricao_municipal_fabrica || "");
    setDataFundacao(f.data_fundacao_fabrica?.slice(0,10) || "");
    setTelefone(f.telefone_fabrica || "");
    setEmail(f.email_fabrica || "");
    setCep(f.cep_fabrica || "");
    setRua(f.rua_fabrica || "");
    setNumero(f.numero_fabrica || "");
    setComplemento(f.complemento_fabrica || "");
    setBairro(f.bairro_fabrica || "");
    setCidade(f.cidade_fabrica || "");
    setEstado(f.estado_fabrica || "");
  };
  useEffect(() => {
    let ativo = true;
    requisicaoJson('/auth/fabrica').then(dados => { if (ativo) { preencher(dados.data); setCarregado(true); } }).catch(e => { if (ativo) alert(e.message); });
    return () => { ativo = false; };
  }, []);

  const salvar = async (e, campos, fechar) => {
    e.preventDefault();
    if (!carregado || salvando) return;
    setSalvando(true);
    try {
      const dados = await requisicaoJson('/auth/fabrica', 'PUT', campos);
      preencher(dados.data);
      const usuario = obterUsuarioSessao();
      salvarSessao(obterToken(), { ...usuario, nome_fabrica_usuario: dados.data.nome_fabrica, fabrica: { ...usuario.fabrica, nome_fabrica: dados.data.nome_fabrica } });
      fechar(false);
    } catch (erro) { alert(erro.message); }
    finally { setSalvando(false); }
  };
  const salvarCadastrais = e => salvar(e, { razao_social_fabrica: razaoSocial, nome_fabrica: nomeFantasia, cnpj_fabrica: cnpj, inscricao_estadual_fabrica: inscricaoEstadual, inscricao_municipal_fabrica: inscricaoMunicipal, data_fundacao_fabrica: dataFundacao, telefone_fabrica: telefone, email_fabrica: email }, setModalCadastraisAberto);
  const salvarEndereco = e => salvar(e, { cep_fabrica: cep, rua_fabrica: rua, numero_fabrica: numero, complemento_fabrica: complemento, bairro_fabrica: bairro, cidade_fabrica: cidade, estado_fabrica: estado }, setModalEnderecoAberto);

  return (
    <div className="tudoDadosConfig">
      <Sidebar paginaAtiva="Configurações" />

      <div className="tudoMenosSidebar">
        <Header />

        <main className="conteudoDadosConfig">
          <div className="topoDadosConfig">
            <button
              type="button"
              className="botaoVoltarConfig"
              onClick={() => navigate("/configuracoes")}
              title="Voltar"
            >
              ←
            </button>
            <h1 className="tituloDadosConfig">Dados da indústria</h1>
          </div>

          {/* Lista de botões divididos */}
          <div className="cardsDadosConfigLista">
            <div
              className="cardOpcaoDados"
              onClick={() => carregado ? setModalCadastraisAberto(true) : alert("Dados da fábrica ainda não carregados. Atualize a página.")}
            >
              <h2>Dados cadastrais</h2>
              <p>Razão social, CNPJ, Inscrição estadual, Contatos...</p>
            </div>

            <div
              className="cardOpcaoDados"
              onClick={() => carregado ? setModalEnderecoAberto(true) : alert("Dados da fábrica ainda não carregados. Atualize a página.")}
            >
              <h2>Endereço</h2>
              <p>CEP, Rua, Número, Bairro, Cidade, Estado...</p>
            </div>
          </div>
        </main>
      </div>

      {/* =====================================================
         POP-UP MODAL: EDITAR DADOS CADASTRAIS
      ===================================================== */}
      {modalCadastraisAberto && (
        <div className="modalOverlay">
          <div className="modalConteudo" style={{ maxWidth: "860px" }}>
            <div className="modalCabecalho">
              <h2>Editar dados cadastrais</h2>
              <button
                type="button"
                className="botaoFecharModal"
                onClick={() => setModalCadastraisAberto(false)}
              >
                &times;
              </button>
            </div>

            <div className="modalCorpo">
              <form onSubmit={salvarCadastrais} style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                <div style={{ display: "flex", gap: "16px" }}>
                  <div style={{ flex: 2, display: "flex", flexDirection: "column", gap: "6px" }}>
                    <label style={{ fontWeight: 600, fontSize: "13px" }}>Razão social:</label>
                    <input
                      type="text"
                      value={razaoSocial}
                      onChange={(e) => setRazaoSocial(e.target.value)}
                      style={{ height: "40px", padding: "0 12px", border: "1px solid #c9939a", borderRadius: "8px" }}
                    />
                  </div>
                  <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: "6px" }}>
                    <label style={{ fontWeight: 600, fontSize: "13px" }}>Nome fantasia:</label>
                    <input
                      type="text"
                      value={nomeFantasia}
                      required
                      onChange={(e) => setNomeFantasia(e.target.value)}
                      style={{ height: "40px", padding: "0 12px", border: "1px solid #c9939a", borderRadius: "8px" }}
                    />
                  </div>
                </div>

                <div style={{ display: "flex", gap: "16px" }}>
                  <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: "6px" }}>
                    <label style={{ fontWeight: 600, fontSize: "13px" }}>CNPJ:</label>
                    <input
                      type="text"
                      value={cnpj}
                      onChange={(e) => setCnpj(e.target.value)}
                      style={{ height: "40px", padding: "0 12px", border: "1px solid #c9939a", borderRadius: "8px" }}
                    />
                  </div>
                  <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: "6px" }}>
                    <label style={{ fontWeight: 600, fontSize: "13px" }}>Inscrição estadual:</label>
                    <input
                      type="text"
                      value={inscricaoEstadual}
                      onChange={(e) => setInscricaoEstadual(e.target.value)}
                      style={{ height: "40px", padding: "0 12px", border: "1px solid #c9939a", borderRadius: "8px" }}
                    />
                  </div>
                  <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: "6px" }}>
                    <label style={{ fontWeight: 600, fontSize: "13px" }}>Inscrição municipal:</label>
                    <input
                      type="text"
                      value={inscricaoMunicipal}
                      onChange={(e) => setInscricaoMunicipal(e.target.value)}
                      style={{ height: "40px", padding: "0 12px", border: "1px solid #c9939a", borderRadius: "8px" }}
                    />
                  </div>
                </div>

                <div style={{ display: "flex", gap: "16px" }}>
                  <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: "6px" }}>
                    <label style={{ fontWeight: 600, fontSize: "13px" }}>Data de fundação:</label>
                    <input
                      type="date"
                      value={dataFundacao}
                      onChange={(e) => setDataFundacao(e.target.value)}
                      style={{ height: "40px", padding: "0 12px", border: "1px solid #c9939a", borderRadius: "8px" }}
                    />
                  </div>
                  <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: "6px" }}>
                    <label style={{ fontWeight: 600, fontSize: "13px" }}>Telefone:</label>
                    <input
                      type="tel"
                      value={telefone}
                      onChange={(e) => setTelefone(e.target.value)}
                      style={{ height: "40px", padding: "0 12px", border: "1px solid #c9939a", borderRadius: "8px" }}
                    />
                  </div>
                  <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: "6px" }}>
                    <label style={{ fontWeight: 600, fontSize: "13px" }}>E-mail:</label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      style={{ height: "40px", padding: "0 12px", border: "1px solid #c9939a", borderRadius: "8px" }}
                    />
                  </div>
                </div>

                <div style={{ display: "flex", justifyContent: "flex-end", gap: "12px", marginTop: "16px" }}>
                  <button
                    type="button"
                    onClick={() => setModalCadastraisAberto(false)}
                    style={{ padding: "10px 20px", borderRadius: "999px", border: "1px solid #d1d5db", background: "#fff", cursor: "pointer", fontWeight: "600" }}
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit" disabled={salvando || !carregado}
                    style={{ padding: "10px 20px", borderRadius: "999px", border: "none", background: "#8e1027", color: "#fff", fontWeight: "600", cursor: "pointer" }}
                  >
                    Salvar alterações
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================
         POP-UP MODAL: EDITAR ENDEREÇO
      ===================================================== */}
      {modalEnderecoAberto && (
        <div className="modalOverlay">
          <div className="modalConteudo" style={{ maxWidth: "860px" }}>
            <div className="modalCabecalho">
              <h2>Editar endereço</h2>
              <button
                type="button"
                className="botaoFecharModal"
                onClick={() => setModalEnderecoAberto(false)}
              >
                &times;
              </button>
            </div>

            <div className="modalCorpo">
              <form onSubmit={salvarEndereco} style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 2fr 1fr 1fr", gap: "12px" }}>
                  <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                    <label style={{ fontWeight: 600, fontSize: "13px" }}>CEP:</label>
                    <input
                      type="text"
                      value={cep}
                      onChange={(e) => setCep(e.target.value)}
                      style={{ height: "40px", padding: "0 12px", border: "1px solid #c9939a", borderRadius: "8px" }}
                    />
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                    <label style={{ fontWeight: 600, fontSize: "13px" }}>Rua/avenida:</label>
                    <input
                      type="text"
                      value={rua}
                      onChange={(e) => setRua(e.target.value)}
                      style={{ height: "40px", padding: "0 12px", border: "1px solid #c9939a", borderRadius: "8px" }}
                    />
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                    <label style={{ fontWeight: 600, fontSize: "13px" }}>Número:</label>
                    <input
                      type="text"
                      value={numero}
                      onChange={(e) => setNumero(e.target.value)}
                      style={{ height: "40px", padding: "0 12px", border: "1px solid #c9939a", borderRadius: "8px" }}
                    />
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                    <label style={{ fontWeight: 600, fontSize: "13px" }}>Complemento:</label>
                    <input
                      type="text"
                      value={complemento}
                      onChange={(e) => setComplemento(e.target.value)}
                      style={{ height: "40px", padding: "0 12px", border: "1px solid #c9939a", borderRadius: "8px" }}
                    />
                  </div>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr 1fr", gap: "12px" }}>
                  <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                    <label style={{ fontWeight: 600, fontSize: "13px" }}>Bairro:</label>
                    <input
                      type="text"
                      value={bairro}
                      onChange={(e) => setBairro(e.target.value)}
                      style={{ height: "40px", padding: "0 12px", border: "1px solid #c9939a", borderRadius: "8px" }}
                    />
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                    <label style={{ fontWeight: 600, fontSize: "13px" }}>Cidade:</label>
                    <input type="text" value={cidade} onChange={e => setCidade(e.target.value)} style={{ height: "40px", padding: "0 12px", border: "1px solid #c9939a", borderRadius: "8px" }} />
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                    <label style={{ fontWeight: 600, fontSize: "13px" }}>Estado:</label>
                    <input type="text" value={estado} onChange={e => setEstado(e.target.value)} style={{ height: "40px", padding: "0 12px", border: "1px solid #c9939a", borderRadius: "8px" }} />
                  </div>
                </div>

                <div style={{ display: "flex", justifyContent: "flex-end", gap: "12px", marginTop: "16px" }}>
                  <button
                    type="button"
                    onClick={() => setModalEnderecoAberto(false)}
                    style={{ padding: "10px 20px", borderRadius: "999px", border: "1px solid #d1d5db", background: "#fff", cursor: "pointer", fontWeight: "600" }}
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit" disabled={salvando || !carregado}
                    style={{ padding: "10px 20px", borderRadius: "999px", border: "none", background: "#8e1027", color: "#fff", fontWeight: "600", cursor: "pointer" }}
                  >
                    Salvar alterações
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

export default DadosConfig;