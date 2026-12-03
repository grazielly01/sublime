import React, { useState, useEffect } from "react";
import "./dadosConfig.css";
import Sidebar from "../../componentes/Sidebar/Sidebar.jsx";
import Header from "../../componentes/Header/Header.jsx";
import { useNavigate } from "react-router-dom";
import { useIndustria } from "../../context/IndustriaContext.jsx";

function DadosConfig() {
  const navigate = useNavigate();
  const { dadosIndustria, atualizarDadosIndustria } = useIndustria();

  // Estados dos dados da indústria sincronizados com o contexto
  const [razaoSocial, setRazaoSocial] = useState(
    dadosIndustria.razaoSocial || "Sweet Sunset Indústria de Confeitaria LTDA"
  );
  const [nomeFantasia, setNomeFantasia] = useState(
    dadosIndustria.nomeFantasia || "Sweet Sunset"
  );
  const [cnpj, setCnpj] = useState(dadosIndustria.cnpj || "12.345.678/9000-90");
  const [inscricaoEstadual, setInscricaoEstadual] = useState(
    dadosIndustria.inscricaoEstadual || "12.345.678/9000-90"
  );
  const [inscricaoMunicipal, setInscricaoMunicipal] = useState(
    dadosIndustria.inscricaoMunicipal || "12.345.678/9000-90"
  );
  const [dataFundacao, setDataFundacao] = useState(
    dadosIndustria.dataFundacao || "01/02/2021"
  );
  const [telefone, setTelefone] = useState(
    dadosIndustria.telefone || "(11) 98765-4321"
  );
  const [email, setEmail] = useState(
    dadosIndustria.email || "Contato@SweetSunset.com.br"
  );

  const [cep, setCep] = useState(dadosIndustria.cep || "01234-567");
  const [rua, setRua] = useState(dadosIndustria.rua || "Rua da Alegria");
  const [numero, setNumero] = useState(dadosIndustria.numero || "012");
  const [complemento, setComplemento] = useState(dadosIndustria.complemento || "-");
  const [bairro, setBairro] = useState(dadosIndustria.bairro || "Bairro da Riqueza");
  const [cidade, setCidade] = useState(dadosIndustria.cidade || "São Paulo");
  const [estado, setEstado] = useState(dadosIndustria.estado || "SP");

  // Estados para controlar os modais
  const [modalCadastraisAberto, setModalCadastraisAberto] = useState(false);
  const [modalEnderecoAberto, setModalEnderecoAberto] = useState(false);

  useEffect(() => {
    setRazaoSocial(dadosIndustria.razaoSocial || "Sweet Sunset Indústria de Confeitaria LTDA");
    setNomeFantasia(dadosIndustria.nomeFantasia || "Sweet Sunset");
    setCnpj(dadosIndustria.cnpj || "12.345.678/9000-90");
    setInscricaoEstadual(dadosIndustria.inscricaoEstadual || "12.345.678/9000-90");
    setInscricaoMunicipal(dadosIndustria.inscricaoMunicipal || "12.345.678/9000-90");
    setDataFundacao(dadosIndustria.dataFundacao || "01/02/2021");
    setTelefone(dadosIndustria.telefone || "(11) 98765-4321");
    setEmail(dadosIndustria.email || "Contato@SweetSunset.com.br");
    setCep(dadosIndustria.cep || "01234-567");
    setRua(dadosIndustria.rua || "Rua da Alegria");
    setNumero(dadosIndustria.numero || "012");
    setComplemento(dadosIndustria.complemento || "-");
    setBairro(dadosIndustria.bairro || "Bairro da Riqueza");
    setCidade(dadosIndustria.cidade || "São Paulo");
    setEstado(dadosIndustria.estado || "SP");
  }, [dadosIndustria]);

  const salvarCadastrais = (e) => {
    e.preventDefault();
    atualizarDadosIndustria({
      razaoSocial: razaoSocial.trim(),
      nomeFantasia: nomeFantasia.trim() || "Sweet Sunset",
      cnpj: cnpj.trim(),
      inscricaoEstadual: inscricaoEstadual.trim(),
      inscricaoMunicipal: inscricaoMunicipal.trim(),
      dataFundacao: dataFundacao.trim(),
      telefone: telefone.trim(),
      email: email.trim(),
    });
    setModalCadastraisAberto(false);
  };

  const salvarEndereco = (e) => {
    e.preventDefault();
    const enderecoFormatado = `${rua.trim()}, ${numero.trim()}${
      complemento.trim() && complemento.trim() !== "-" ? ` (${complemento.trim()})` : ""
    } - ${bairro.trim()}, ${cidade.trim()} - ${estado.trim()}`;

    atualizarDadosIndustria({
      cep: cep.trim(),
      rua: rua.trim(),
      numero: numero.trim(),
      complemento: complemento.trim(),
      bairro: bairro.trim(),
      cidade: cidade.trim(),
      estado: estado.trim(),
      endereco: enderecoFormatado,
    });
    setModalEnderecoAberto(false);
  };

  return (
    <div className="tudoDadosConfig">
      <Sidebar paginaAtiva="Configurações" />

      <div className="tudoMenosSidebar">
        <Header nomeIndustria={dadosIndustria.nomeFantasia || "Sweet Sunset"} />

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
              onClick={() => setModalCadastraisAberto(true)}
            >
              <h2>Dados cadastrais</h2>
              <p>
                {dadosIndustria.nomeFantasia} · {dadosIndustria.cnpj} · {dadosIndustria.email}
              </p>
            </div>

            <div
              className="cardOpcaoDados"
              onClick={() => setModalEnderecoAberto(true)}
            >
              <h2>Endereço</h2>
              <p>
                {dadosIndustria.endereco ||
                  `${dadosIndustria.rua}, ${dadosIndustria.numero} - ${dadosIndustria.bairro}, ${dadosIndustria.cidade} - ${dadosIndustria.estado}`}
              </p>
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
              <form
                onSubmit={salvarCadastrais}
                style={{ display: "flex", flexDirection: "column", gap: "16px" }}
              >
                <div style={{ display: "flex", gap: "16px" }}>
                  <div
                    style={{
                      flex: 2,
                      display: "flex",
                      flexDirection: "column",
                      gap: "6px",
                    }}
                  >
                    <label style={{ fontWeight: 600, fontSize: "13px" }}>
                      Razão social:
                    </label>
                    <input
                      type="text"
                      value={razaoSocial}
                      onChange={(e) => setRazaoSocial(e.target.value)}
                      required
                      style={{
                        height: "40px",
                        padding: "0 12px",
                        border: "1px solid #c9939a",
                        borderRadius: "8px",
                      }}
                    />
                  </div>
                  <div
                    style={{
                      flex: 1,
                      display: "flex",
                      flexDirection: "column",
                      gap: "6px",
                    }}
                  >
                    <label style={{ fontWeight: 600, fontSize: "13px" }}>
                      Nome fantasia:
                    </label>
                    <input
                      type="text"
                      value={nomeFantasia}
                      onChange={(e) => setNomeFantasia(e.target.value)}
                      required
                      style={{
                        height: "40px",
                        padding: "0 12px",
                        border: "1px solid #c9939a",
                        borderRadius: "8px",
                      }}
                    />
                  </div>
                </div>

                <div style={{ display: "flex", gap: "16px" }}>
                  <div
                    style={{
                      flex: 1,
                      display: "flex",
                      flexDirection: "column",
                      gap: "6px",
                    }}
                  >
                    <label style={{ fontWeight: 600, fontSize: "13px" }}>CNPJ:</label>
                    <input
                      type="text"
                      value={cnpj}
                      onChange={(e) => setCnpj(e.target.value)}
                      required
                      style={{
                        height: "40px",
                        padding: "0 12px",
                        border: "1px solid #c9939a",
                        borderRadius: "8px",
                      }}
                    />
                  </div>
                  <div
                    style={{
                      flex: 1,
                      display: "flex",
                      flexDirection: "column",
                      gap: "6px",
                    }}
                  >
                    <label style={{ fontWeight: 600, fontSize: "13px" }}>
                      Inscrição estadual:
                    </label>
                    <input
                      type="text"
                      value={inscricaoEstadual}
                      onChange={(e) => setInscricaoEstadual(e.target.value)}
                      style={{
                        height: "40px",
                        padding: "0 12px",
                        border: "1px solid #c9939a",
                        borderRadius: "8px",
                      }}
                    />
                  </div>
                  <div
                    style={{
                      flex: 1,
                      display: "flex",
                      flexDirection: "column",
                      gap: "6px",
                    }}
                  >
                    <label style={{ fontWeight: 600, fontSize: "13px" }}>
                      Inscrição municipal:
                    </label>
                    <input
                      type="text"
                      value={inscricaoMunicipal}
                      onChange={(e) => setInscricaoMunicipal(e.target.value)}
                      style={{
                        height: "40px",
                        padding: "0 12px",
                        border: "1px solid #c9939a",
                        borderRadius: "8px",
                      }}
                    />
                  </div>
                </div>

                <div style={{ display: "flex", gap: "16px" }}>
                  <div
                    style={{
                      flex: 1,
                      display: "flex",
                      flexDirection: "column",
                      gap: "6px",
                    }}
                  >
                    <label style={{ fontWeight: 600, fontSize: "13px" }}>
                      Data de fundação:
                    </label>
                    <input
                      type="text"
                      value={dataFundacao}
                      onChange={(e) => setDataFundacao(e.target.value)}
                      style={{
                        height: "40px",
                        padding: "0 12px",
                        border: "1px solid #c9939a",
                        borderRadius: "8px",
                      }}
                    />
                  </div>
                  <div
                    style={{
                      flex: 1,
                      display: "flex",
                      flexDirection: "column",
                      gap: "6px",
                    }}
                  >
                    <label style={{ fontWeight: 600, fontSize: "13px" }}>
                      Telefone:
                    </label>
                    <input
                      type="tel"
                      value={telefone}
                      onChange={(e) => setTelefone(e.target.value)}
                      style={{
                        height: "40px",
                        padding: "0 12px",
                        border: "1px solid #c9939a",
                        borderRadius: "8px",
                      }}
                    />
                  </div>
                  <div
                    style={{
                      flex: 1,
                      display: "flex",
                      flexDirection: "column",
                      gap: "6px",
                    }}
                  >
                    <label style={{ fontWeight: 600, fontSize: "13px" }}>
                      E-mail:
                    </label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      style={{
                        height: "40px",
                        padding: "0 12px",
                        border: "1px solid #c9939a",
                        borderRadius: "8px",
                      }}
                    />
                  </div>
                </div>

                <div
                  style={{
                    display: "flex",
                    justifyContent: "flex-end",
                    gap: "12px",
                    marginTop: "16px",
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setModalCadastraisAberto(false)}
                    style={{
                      padding: "10px 20px",
                      borderRadius: "999px",
                      border: "1px solid #d1d5db",
                      background: "#fff",
                      cursor: "pointer",
                      fontWeight: "600",
                    }}
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    style={{
                      padding: "10px 20px",
                      borderRadius: "999px",
                      border: "none",
                      background: "#8e1027",
                      color: "#fff",
                      fontWeight: "600",
                      cursor: "pointer",
                    }}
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
              <form
                onSubmit={salvarEndereco}
                style={{ display: "flex", flexDirection: "column", gap: "16px" }}
              >
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1fr 2fr 1fr 1fr",
                    gap: "12px",
                  }}
                >
                  <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                    <label style={{ fontWeight: 600, fontSize: "13px" }}>CEP:</label>
                    <input
                      type="text"
                      value={cep}
                      onChange={(e) => setCep(e.target.value)}
                      required
                      style={{
                        height: "40px",
                        padding: "0 12px",
                        border: "1px solid #c9939a",
                        borderRadius: "8px",
                      }}
                    />
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                    <label style={{ fontWeight: 600, fontSize: "13px" }}>
                      Rua/avenida:
                    </label>
                    <input
                      type="text"
                      value={rua}
                      onChange={(e) => setRua(e.target.value)}
                      required
                      style={{
                        height: "40px",
                        padding: "0 12px",
                        border: "1px solid #c9939a",
                        borderRadius: "8px",
                      }}
                    />
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                    <label style={{ fontWeight: 600, fontSize: "13px" }}>
                      Número:
                    </label>
                    <input
                      type="text"
                      value={numero}
                      onChange={(e) => setNumero(e.target.value)}
                      required
                      style={{
                        height: "40px",
                        padding: "0 12px",
                        border: "1px solid #c9939a",
                        borderRadius: "8px",
                      }}
                    />
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                    <label style={{ fontWeight: 600, fontSize: "13px" }}>
                      Complemento:
                    </label>
                    <input
                      type="text"
                      value={complemento}
                      onChange={(e) => setComplemento(e.target.value)}
                      style={{
                        height: "40px",
                        padding: "0 12px",
                        border: "1px solid #c9939a",
                        borderRadius: "8px",
                      }}
                    />
                  </div>
                </div>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "2fr 1fr 1fr",
                    gap: "12px",
                  }}
                >
                  <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                    <label style={{ fontWeight: 600, fontSize: "13px" }}>Bairro:</label>
                    <input
                      type="text"
                      value={bairro}
                      onChange={(e) => setBairro(e.target.value)}
                      required
                      style={{
                        height: "40px",
                        padding: "0 12px",
                        border: "1px solid #c9939a",
                        borderRadius: "8px",
                      }}
                    />
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                    <label style={{ fontWeight: 600, fontSize: "13px" }}>Cidade:</label>
                    <select
                      value={cidade}
                      onChange={(e) => setCidade(e.target.value)}
                      style={{
                        height: "40px",
                        padding: "0 8px",
                        border: "1px solid #c9939a",
                        borderRadius: "8px",
                        background: "#fff",
                      }}
                    >
                      <option value="São Paulo">São Paulo</option>
                      <option value="Rio de Janeiro">Rio de Janeiro</option>
                      <option value="Campinas">Campinas</option>
                    </select>
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                    <label style={{ fontWeight: 600, fontSize: "13px" }}>Estado:</label>
                    <select
                      value={estado}
                      onChange={(e) => setEstado(e.target.value)}
                      style={{
                        height: "40px",
                        padding: "0 8px",
                        border: "1px solid #c9939a",
                        borderRadius: "8px",
                        background: "#fff",
                      }}
                    >
                      <option value="SP">SP</option>
                      <option value="RJ">RJ</option>
                      <option value="MG">MG</option>
                    </select>
                  </div>
                </div>

                <div
                  style={{
                    display: "flex",
                    justifyContent: "flex-end",
                    gap: "12px",
                    marginTop: "16px",
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setModalEnderecoAberto(false)}
                    style={{
                      padding: "10px 20px",
                      borderRadius: "999px",
                      border: "1px solid #d1d5db",
                      background: "#fff",
                      cursor: "pointer",
                      fontWeight: "600",
                    }}
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    style={{
                      padding: "10px 20px",
                      borderRadius: "999px",
                      border: "none",
                      background: "#8e1027",
                      color: "#fff",
                      fontWeight: "600",
                      cursor: "pointer",
                    }}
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





