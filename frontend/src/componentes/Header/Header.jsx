import "./Header.css";
import useLogoFabrica from "../../services/useLogoFabrica.js";
import { nomeFabricaSessao } from "../../services/api.js";
import { useNavigate } from "react-router-dom";

function Header({
  nomeIndustria = "Nome da indústria",
  logoIndustria,
  temNotificacoes = true,
  aoClicarNotificacoes,
}) {
  const navigate = useNavigate();
  const logoFabrica = useLogoFabrica();

  const lidarCliqueNotificacao = () => {
    if (aoClicarNotificacoes) {
      aoClicarNotificacoes();
      return;
    }
    navigate("/alertas");
  };

  return (
    <div className="divHeader">
      <header className="header">
        <div className="grupoMarcaHeader">
          <div className="logoIndustria">
            {logoFabrica ? (
              <img src={logoFabrica} alt={nomeFabricaSessao() || "Indústria"} className="imagemLogo" />
            ) : (
              <div className="logoVazia"></div>
            )}
          </div>

          <h2 className="nomeIndustria">{nomeFabricaSessao() || "Indústria"}</h2>
        </div>

        <button
          type="button"
          className="botaoNotificacaoHeader"
          onClick={lidarCliqueNotificacao}
          aria-label="Notificações"
          title="Notificações"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
            <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
          </svg>
          {temNotificacoes && <span className="pontoNotificacaoHeader" />}
        </button>
      </header>
    </div>
  );
}

export default Header;