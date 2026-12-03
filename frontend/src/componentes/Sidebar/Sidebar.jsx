import "./Sidebar.css";
import { Link, useLocation } from "react-router-dom";
import { useState, useEffect } from "react";
import { requisicaoPerfil } from "../../services/api.js";

const ITENS_MENU = [
  {
    label: "Visão geral",
    to: "/visaogeral",
    icone: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 11.5 12 4l9 7.5" />
        <path d="M5.5 10v9.5a1 1 0 0 0 1 1H9v-6h6v6h2.5a1 1 0 0 0 1-1V10" />
      </svg>
    ),
  },
  {
    label: "Dashboard",
    to: "/dashboard",
    icone: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M13 17V9" />
        <path d="M18 17V5" />
        <path d="M3 3v16a2 2 0 0 0 2 2h16" />
        <path d="M8 17v-3" />
      </svg>
    ),
  },
  {
    label: "Fluxo de caixa",
    to: "/fluxocaixa",
    icone: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a2 2 0 0 0 1-1" />
        <path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4" />
      </svg>
    ),
  },
  {
    label: "Estoque",
    to: "/estoque",
    icone: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M21 8 12 3 3 8v8l9 5 9-5V8Z" />
        <path d="M3 8l9 5 9-5M12 13v8" />
      </svg>
    ),
  },
  {
    label: "Produção",
    to: "/producao",
    icone: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M17 21a1 1 0 0 0 1-1v-5.35c0-.457.316-.844.727-1.041a4 4 0 0 0-2.134-7.589 5 5 0 0 0-9.186 0 4 4 0 0 0-2.134 7.588c.411.198.727.585.727 1.041V20a1 1 0 0 0 1 1Z" />
        <path d="M6 17h12" />
      </svg>
    ),
  },
  {
    label: "Calendário",
    to: "/calendario",
    icone: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="5" width="18" height="16" rx="2" />
        <path d="M3 10h18M8 3v4M16 3v4" />
      </svg>
    ),
  },
  {
    label: "Pedidos",
    to: "/pedidos",
    icone: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M16 10a4 4 0 0 1-8 0" />
        <path d="M3.103 6.034h17.794" />
        <path d="M3.4 5.467a2 2 0 0 0-.4 1.2V20a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6.667a2 2 0 0 0-.4-1.2l-2-2.667A2 2 0 0 0 17 2H7a2 2 0 0 0-1.6.8z" />
      </svg>
    ),
  },
  {
    label: "Produtos",
    to: "/produtos",
    icone: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M16 13H3" />
        <path d="M16 17H3" />
        <path d="m7.2 7.9-3.388 2.5A2 2 0 0 0 3 12.01V20a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1v-8.654c0-2-2.44-6.026-6.44-8.026a1 1 0 0 0-1.082.057L10.4 5.6" />
        <circle cx="9" cy="7" r="2" />
      </svg>
    ),
  },
  {
    label: "Alertas",
    to: "/alertas",
    icone: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M10.3 4.3a2 2 0 0 1 3.4 0l7.6 13.2a2 2 0 0 1-1.7 3H4.4a2 2 0 0 1-1.7-3l7.6-13.2Z" />
        <path d="M12 9.5v4" />
        <path d="M12 17h.01" />
      </svg>
    ),
  },
];

function Sidebar({ paginaAtiva = "" }) {
  const { pathname } = useLocation();
  const [fotoUrl, setFotoUrl] = useState("");

  useEffect(() => {
    let ativo = true;
    let versao = 0;

    const carregarFoto = async () => {
      const atual = ++versao;

      try {
        const dados = await requisicaoPerfil("/foto");

        if (ativo && atual === versao) {
          setFotoUrl(dados.foto || "");
        }
      } catch (error) {
        if (ativo && atual === versao) {
          setFotoUrl("");
        }
      }
    };

    carregarFoto();

    window.addEventListener("sublime-perfil-alterado", carregarFoto);

    return () => {
      ativo = false;
      window.removeEventListener("sublime-perfil-alterado", carregarFoto);
    };
  }, []);

  const ehAtivo = (item) => {
    if (paginaAtiva) {
      return item.label.toLowerCase() === paginaAtiva.toLowerCase();
    }
    return pathname === item.to;
  };

  return (
    <div className="divSidebar">
      <nav className="sidebar" aria-label="Menu principal">
        <Link
          to="/minhaConta"
          className={`itemMenu topoSidebar ${pathname === "/minhaConta" ? "itemAtivo" : ""}`}
        >
          <span className="iconeItem marcaBadge">
            {fotoUrl ? (
              <img
                src={fotoUrl}
                alt="Foto de perfil"
                style={{
                  width: "100%",
                  height: "100%",
                  objectFit: "cover",
                  borderRadius: "50%"
                }}
              />
            ) : (
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M17.925 20.056a6 6 0 0 0-11.851.001" />
                <circle cx="12" cy="11" r="4" />
                <circle cx="12" cy="12" r="10" />
              </svg>
            )}
          </span>
          <span id="idMinhaConta" className="textoItem marcaTitulo">
            Minha conta
          </span>
        </Link>

        <div className="secaoRotulo">MENU</div>

        <div className="listaMenu">
          {ITENS_MENU.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className={`itemMenu ${ehAtivo(item) ? "itemAtivo" : ""}`}
            >
              <span className="iconeItem">{item.icone}</span>
              <span className="textoItem">{item.label}</span>
            </Link>
          ))}
        </div>

        <div className="secaoRotulo">GERAL</div>

        <div className="rodapeSidebar">
          <Link
            to="/configuracoes"
            className={`itemMenu ${pathname === "/configuracoes" ? "itemAtivo" : ""}`}
          >
            <span className="iconeItem">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="3" />
                <path d="M19 12a7 7 0 0 0-.1-1.2l2-1.5-2-3.4-2.3.9a7 7 0 0 0-2-1.2L14 3h-4l-.6 2.6a7 7 0 0 0-2 1.2l-2.3-.9-2 3.4 2 1.5a7 7 0 0 0 0 2.4l-2 1.5 2 3.4 2.3-.9a7 7 0 0 0 2 1.2L10 21h4l.6-2.6a7 7 0 0 0 2-1.2l2.3.9 2-3.4-2-1.5a7 7 0 0 0 .1-1.2Z" />
              </svg>
            </span>
            <span className="textoItem">Configurações</span>
          </Link>

          <Link to="/sair" className="itemMenu itemSair">
            <span className="iconeItem">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M15 4H6v16h9" />
                <path d="M10 12h11m0 0-3-3m3 3-3 3" />
              </svg>
            </span>
            <span className="textoItem">Sair</span>
          </Link>
        </div>
      </nav>
    </div>
  );
}

export default Sidebar;