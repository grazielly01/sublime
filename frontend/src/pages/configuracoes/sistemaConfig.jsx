
import { useState } from "react";
import "./sistemaConfig.css";
import { useLanguage } from "../../context/LanguageContext.jsx";
import Sidebar from "../../componentes/Sidebar/Sidebar.jsx";
import Header from "../../componentes/Header/Header.jsx";
import { useNavigate } from "react-router-dom";

function SistemaConfig() {
  const navigate = useNavigate();

  const {
    idioma,
    setIdioma,
    formatoData,
    setFormatoData,
    t
  } = useLanguage();

  // Estados dos modais de sistema
  const [modalIdiomaAberto, setModalIdiomaAberto] = useState(false);
  const [modalBackupAberto, setModalBackupAberto] = useState(false);
  const [modalAparenciaAberto, setModalAparenciaAberto] = useState(false);

  // Estados temporários do modal de idioma e formato
  const [idiomaTemp, setIdiomaTemp] = useState(idioma);
  const [formatoTemp, setFormatoTemp] = useState(formatoData);

  // Estados dos demais modais
  const [frequenciaBackup, setFrequenciaBackup] = useState("Diário");
  const [horarioBackup, setHorarioBackup] = useState("02:00");
  const [temaSelecionado, setTemaSelecionado] = useState("Vinho");

  const abrirModalIdioma = () => {
    setIdiomaTemp(idioma);
    setFormatoTemp(formatoData);
    setModalIdiomaAberto(true);
  };

  const handleSalvarIdioma = () => {
    setIdioma(idiomaTemp);
    setFormatoData(formatoTemp);
    setModalIdiomaAberto(false);
  };

  const nomeTemaTraduzido = (tema) => {
    const mapa = {
      Claro: t("temaClaro"),
      Rosa: t("temaRosa"),
      Vinho: t("temaVinho"),
      Escuro: t("temaEscuro"),
    };

    return mapa[tema] || tema;
  };

  return (
    <div className="tudoSistemaConfig">
      <Sidebar paginaAtiva={t("configuracoes")} />

      <div className="tudoMenosSidebar">
        <Header />

        <main className="conteudoSistemaConfig">
          <div className="topoSistemaConfig">
            <button
              className="botaoVoltarSistema"
              onClick={() => navigate("/configuracoes")}
              title={t("voltar")}
            >
              ←
            </button>

            <h1 className="tituloSistemaConfig">
              {t("sistema")}
            </h1>
          </div>

          {/* Cards / Botões divididos para abrir os modais específicos */}
          <div className="cardsSistemaConfigLista">
            <div
              className="cardOpcaoSistema"
              onClick={abrirModalIdioma}
            >
              <h2>{t("idiomaEFormato")}</h2>
              <p>{t("idiomaEFormatoDesc")}</p>
            </div>

            <div
              className="cardOpcaoSistema"
              onClick={() => setModalBackupAberto(true)}
            >
              <h2>{t("backupAutomatico")}</h2>
              <p>{t("backupAutomaticoDesc")}</p>
            </div>

            <div
              className="cardOpcaoSistema"
              onClick={() => setModalAparenciaAberto(true)}
            >
              <h2>{t("aparenciaECores")}</h2>
              <p>{t("aparenciaECoresDesc")}</p>
            </div>
          </div>
        </main>
      </div>

      {/* =====================================================
         POP-UP MODAL: IDIOMA E FORMATO
      ===================================================== */}
      {modalIdiomaAberto && (
        <div className="modalOverlay">
          <div
            className="modalConteudo"
            style={{
              maxWidth: "650px",
              width: "90%",
              padding: "32px"
            }}
          >
            <div
              className="modalCabecalho"
              style={{ marginBottom: "20px" }}
            >
              <h2 style={{ fontSize: "22px" }}>
                {t("idiomaEFormato")}
              </h2>

              <button
                type="button"
                className="botaoFecharModal"
                onClick={() => setModalIdiomaAberto(false)}
                style={{ fontSize: "24px" }}
              >
                &times;
              </button>
            </div>

            <div
              className="modalCorpo"
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "20px"
              }}
            >
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "8px"
                }}
              >
                <label
                  style={{
                    fontWeight: 600,
                    fontSize: "15px"
                  }}
                >
                  {t("idiomaDoSistema")}
                </label>

                <select
                  value={idiomaTemp}
                  onChange={(e) => setIdiomaTemp(e.target.value)}
                  style={{
                    height: "46px",
                    padding: "0 12px",
                    borderRadius: "8px",
                    border: "1px solid #c9939a",
                    background: "#fff",
                    fontSize: "15px"
                  }}
                >
                  <option value="pt-BR">Português (BR)</option>
                  <option value="en-US">English (US)</option>
                </select>
              </div>

              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "8px"
                }}
              >
                <label
                  style={{
                    fontWeight: 600,
                    fontSize: "15px"
                  }}
                >
                  {t("formatoDaData")}
                </label>

                <select
                  value={formatoTemp}
                  onChange={(e) => setFormatoTemp(e.target.value)}
                  style={{
                    height: "46px",
                    padding: "0 12px",
                    borderRadius: "8px",
                    border: "1px solid #c9939a",
                    background: "#fff",
                    fontSize: "15px"
                  }}
                >
                  <option value="DD/MM/AAAA">
                    {idioma === "en-US" ? "DD/MM/YYYY" : "DD/MM/AAAA"}
                  </option>

                  <option value="MM/DD/YYYY">
                    MM/DD/YYYY
                  </option>
                </select>
              </div>

              <div
                style={{
                  display: "flex",
                  justifyContent: "flex-end",
                  gap: "12px",
                  marginTop: "16px"
                }}
              >
                <button
                  type="button"
                  onClick={() => setModalIdiomaAberto(false)}
                  style={{
                    padding: "12px 24px",
                    borderRadius: "999px",
                    border: "1px solid #d1d5db",
                    background: "#fff",
                    cursor: "pointer",
                    fontWeight: "600",
                    fontSize: "15px"
                  }}
                >
                  {t("cancelar")}
                </button>

                <button
                  type="button"
                  onClick={handleSalvarIdioma}
                  style={{
                    padding: "12px 24px",
                    borderRadius: "999px",
                    border: "none",
                    background: "#8e1027",
                    color: "#fff",
                    fontWeight: "600",
                    cursor: "pointer",
                    fontSize: "15px"
                  }}
                >
                  {t("salvarAlteracoes")}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================
         POP-UP MODAL: BACKUP AUTOMÁTICO
      ===================================================== */}
      {modalBackupAberto && (
        <div className="modalOverlay">
          <div
            className="modalConteudo"
            style={{
              maxWidth: "650px",
              width: "90%",
              padding: "32px"
            }}
          >
            <div
              className="modalCabecalho"
              style={{ marginBottom: "20px" }}
            >
              <h2 style={{ fontSize: "22px" }}>
                {t("backupAutomatico")}
              </h2>

              <button
                type="button"
                className="botaoFecharModal"
                onClick={() => setModalBackupAberto(false)}
                style={{ fontSize: "24px" }}
              >
                &times;
              </button>
            </div>

            <div
              className="modalCorpo"
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "20px"
              }}
            >
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "8px"
                }}
              >
                <label
                  style={{
                    fontWeight: 600,
                    fontSize: "15px"
                  }}
                >
                  {t("frequenciaBackupLabel")}
                </label>

                <select
                  value={frequenciaBackup}
                  onChange={(e) => setFrequenciaBackup(e.target.value)}
                  style={{
                    height: "46px",
                    padding: "0 12px",
                    borderRadius: "8px",
                    border: "1px solid #c9939a",
                    background: "#fff",
                    fontSize: "15px"
                  }}
                >
                  <option value="Diário">{t("diario")}</option>
                  <option value="Semanal">{t("semanal")}</option>
                  <option value="Mensal">{t("mensal")}</option>
                </select>
              </div>

              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "8px"
                }}
              >
                <label
                  style={{
                    fontWeight: 600,
                    fontSize: "15px"
                  }}
                >
                  {t("horarioBackupLabel")}
                </label>

                <input
                  type="time"
                  value={horarioBackup}
                  onChange={(e) => setHorarioBackup(e.target.value)}
                  style={{
                    height: "46px",
                    padding: "0 12px",
                    borderRadius: "8px",
                    border: "1px solid #c9939a",
                    background: "#fff",
                    fontSize: "15px"
                  }}
                />
              </div>

              <div
                style={{
                  padding: "16px",
                  background: "#fff5f3",
                  borderRadius: "8px",
                  border: "1px solid #efc5c8",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center"
                }}
              >
                <span
                  style={{
                    fontSize: "14px",
                    color: "#6b5558"
                  }}
                >
                  Backup pelo sistema ainda não implementado
                </span>

                <button
                  type="button"
                  onClick={() =>
                    alert("O backup pelo sistema ainda não está implementado.")
                  }
                  style={{
                    background: "#fff",
                    color: "#9d0926",
                    border: "1px solid #9d0926",
                    padding: "8px 16px",
                    borderRadius: "8px",
                    fontWeight: "700",
                    cursor: "pointer",
                    fontSize: "13px"
                  }}
                >
                  {t("realizarAgora")}
                </button>
              </div>

              <div
                style={{
                  display: "flex",
                  justifyContent: "flex-end",
                  gap: "12px",
                  marginTop: "16px"
                }}
              >
                <button
                  type="button"
                  onClick={() => setModalBackupAberto(false)}
                  style={{
                    padding: "12px 24px",
                    borderRadius: "999px",
                    border: "1px solid #d1d5db",
                    background: "#fff",
                    cursor: "pointer",
                    fontWeight: "600",
                    fontSize: "15px"
                  }}
                >
                  {t("cancelar")}
                </button>

                <button
                  type="button"
                  onClick={() =>
                    alert("Essa configuração ainda não é persistida pelo sistema.")
                  }
                  style={{
                    padding: "12px 24px",
                    borderRadius: "999px",
                    border: "none",
                    background: "#8e1027",
                    color: "#fff",
                    fontWeight: "600",
                    cursor: "pointer",
                    fontSize: "15px"
                  }}
                >
                  {t("salvarAlteracoes")}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================
         POP-UP MODAL: APARÊNCIA E CORES
      ===================================================== */}
      {modalAparenciaAberto && (
        <div className="modalOverlay">
          <div
            className="modalConteudo"
            style={{
              maxWidth: "650px",
              width: "90%",
              padding: "32px"
            }}
          >
            <div
              className="modalCabecalho"
              style={{ marginBottom: "20px" }}
            >
              <h2 style={{ fontSize: "22px" }}>
                {t("aparenciaECores")}
              </h2>

              <button
                type="button"
                className="botaoFecharModal"
                onClick={() => setModalAparenciaAberto(false)}
                style={{ fontSize: "24px" }}
              >
                &times;
              </button>
            </div>

            <div
              className="modalCorpo"
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "20px"
              }}
            >
              <p
                style={{
                  color: "#7A6E6C",
                  fontSize: "15px"
                }}
              >
                {t("selecionarTemaDesc")}{" "}
                <strong>
                  {nomeTemaTraduzido(temaSelecionado)}
                </strong>
                :
              </p>

              <div
                style={{
                  display: "flex",
                  gap: "20px",
                  alignItems: "center"
                }}
              >
                <div
                  onClick={() => setTemaSelecionado("Claro")}
                  style={{
                    textAlign: "center",
                    cursor: "pointer"
                  }}
                >
                  <div
                    style={{
                      width: "54px",
                      height: "54px",
                      borderRadius: "50%",
                      background: "#fff5f3",
                      border: temaSelecionado === "Claro"
                        ? "3px solid #9d0926"
                        : "1px solid #d5b4b8",
                      boxShadow: "0 3px 7px rgba(0,0,0,0.08)"
                    }}
                  />

                  <span
                    style={{
                      fontSize: "13px",
                      fontWeight: 600,
                      marginTop: "6px",
                      display: "block"
                    }}
                  >
                    {t("temaClaro")}
                  </span>
                </div>

                <div
                  onClick={() => setTemaSelecionado("Rosa")}
                  style={{
                    textAlign: "center",
                    cursor: "pointer"
                  }}
                >
                  <div
                    style={{
                      width: "54px",
                      height: "54px",
                      borderRadius: "50%",
                      background: "#f5c6cb",
                      border: temaSelecionado === "Rosa"
                        ? "3px solid #9d0926"
                        : "1px solid #d5b4b8",
                      boxShadow: "0 3px 7px rgba(0,0,0,0.08)"
                    }}
                  />

                  <span
                    style={{
                      fontSize: "13px",
                      fontWeight: 600,
                      marginTop: "6px",
                      display: "block"
                    }}
                  >
                    {t("temaRosa")}
                  </span>
                </div>

                <div
                  onClick={() => setTemaSelecionado("Vinho")}
                  style={{
                    textAlign: "center",
                    cursor: "pointer"
                  }}
                >
                  <div
                    style={{
                      width: "54px",
                      height: "54px",
                      borderRadius: "50%",
                      background: "#9d0926",
                      border: temaSelecionado === "Vinho"
                        ? "3px solid #9d0926"
                        : "1px solid #d5b4b8",
                      boxShadow: "0 3px 7px rgba(0,0,0,0.08)"
                    }}
                  />

                  <span
                    style={{
                      fontSize: "13px",
                      fontWeight: 600,
                      marginTop: "6px",
                      display: "block"
                    }}
                  >
                    {t("temaVinho")}
                  </span>
                </div>

                <div
                  onClick={() => setTemaSelecionado("Escuro")}
                  style={{
                    textAlign: "center",
                    cursor: "pointer"
                  }}
                >
                  <div
                    style={{
                      width: "54px",
                      height: "54px",
                      borderRadius: "50%",
                      background: "#4a2c2a",
                      border: temaSelecionado === "Escuro"
                        ? "3px solid #9d0926"
                        : "1px solid #d5b4b8",
                      boxShadow: "0 3px 7px rgba(0,0,0,0.08)"
                    }}
                  />

                  <span
                    style={{
                      fontSize: "13px",
                      fontWeight: 600,
                      marginTop: "6px",
                      display: "block"
                    }}
                  >
                    {t("temaEscuro")}
                  </span>
                </div>
              </div>

              <div
                style={{
                  display: "flex",
                  justifyContent: "flex-end",
                  gap: "12px",
                  marginTop: "16px"
                }}
              >
                <button
                  type="button"
                  onClick={() => setModalAparenciaAberto(false)}
                  style={{
                    padding: "12px 24px",
                    borderRadius: "999px",
                    border: "1px solid #d1d5db",
                    background: "#fff",
                    cursor: "pointer",
                    fontWeight: "600",
                    fontSize: "15px"
                  }}
                >
                  {t("cancelar")}
                </button>

                <button
                  type="button"
                  onClick={() =>
                    alert("Essa configuração ainda não é persistida pelo sistema.")
                  }
                  style={{
                    padding: "12px 24px",
                    borderRadius: "999px",
                    border: "none",
                    background: "#8e1027",
                    color: "#fff",
                    fontWeight: "600",
                    cursor: "pointer",
                    fontSize: "15px"
                  }}
                >
                  {t("salvarAlteracoes")}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default SistemaConfig;
