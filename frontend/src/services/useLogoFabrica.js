import { useEffect, useState } from "react";
import { obterToken, requisicaoJson } from "./api.js";

// Cada sessão consulta apenas a logo de sua própria fábrica.
export default function useLogoFabrica() {
  const token = obterToken();
  const [resultado, setResultado] = useState(null);

  useEffect(() => {
    let ativo = true;
    let versao = 0;

    const carregar = async () => {
      const atual = ++versao;
      if (!token || obterToken() !== token) return;
      try {
        const dados = await requisicaoJson("/auth/fabrica/logo");
        if (ativo && atual === versao && obterToken() === token) {
          setResultado({ token, logo: dados.logo || null });
        }
      } catch {
        if (ativo && atual === versao && obterToken() === token) {
          setResultado({ token, logo: null });
        }
      }
    };

    carregar();
    window.addEventListener("sublime-logo-fabrica-alterada", carregar);
    return () => {
      ativo = false;
      window.removeEventListener("sublime-logo-fabrica-alterada", carregar);
    };
  }, [token]);

  return token && resultado?.token === token ? resultado.logo : null;
}
