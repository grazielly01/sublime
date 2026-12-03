import {
  API_URL,
  obterHeadersAutenticacao
} from "./api.js";

const API_DASHBOARD = `${API_URL}/dashboard`;

// Busca os dados do Dashboard no backend.
export async function buscarDashboard() {
  const resposta = await fetch(API_DASHBOARD, {
    headers: {
      ...obterHeadersAutenticacao()
    },
    cache: "no-store"
  });

  const resultado = await resposta.json().catch(() => null);

  if (!resposta.ok || !resultado?.sucesso) {
    throw new Error(
      resultado?.mensagem ||
      resultado?.error ||
      `Não foi possível carregar o Dashboard. HTTP ${resposta.status}`
    );
  }

  return resultado.dados;
}

// Salva as alterações realizadas nas metas.
export async function salvarMetas(metas) {
  const resposta = await fetch(`${API_DASHBOARD}/metas`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      ...obterHeadersAutenticacao()
    },
    body: JSON.stringify({ metas })
  });

  const resultado = await resposta.json().catch(() => null);

  if (!resposta.ok || !resultado?.sucesso) {
    throw new Error(
      resultado?.mensagem ||
      resultado?.error ||
      `Não foi possível atualizar as metas. HTTP ${resposta.status}`
    );
  }

  return resultado.dados;
}