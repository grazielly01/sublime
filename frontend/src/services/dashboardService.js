import { API_URL } from "./api.js";

const API_DASHBOARD = `${API_URL}/dashboard`;

// Na Vercel, o endereço precisa apontar para o backend publicado,
// não para a máquina de quem está acessando o sistema.
async function requisitar(url, opcoes) {
  if (import.meta.env.PROD && (!import.meta.env.VITE_API_URL?.trim() || !/^https:\/\//i.test(API_URL) || /^https:\/\/(localhost|127\.0\.0\.1|\[::1\])(?::|\/|$)/i.test(API_URL))) {
    throw new Error("Configure VITE_API_URL com o endereço HTTPS do backend na Vercel e publique novamente.");
  }
  let resposta;
  try {
    resposta = await fetch(url, opcoes);
  } catch (erro) {
    console.error("Falha de conexão com a API do Dashboard:", url, erro);
    throw new Error("Não foi possível conectar ao backend do Dashboard. Confira se a API está disponível.");
  }
  let resultado;
  try {
    resultado = await resposta.json();
  } catch {
    throw new Error(`O servidor não retornou JSON (HTTP ${resposta.status}). Confira o endereço da API.`);
  }
  if (!resposta.ok || !resultado?.sucesso) {
    throw new Error(`${resultado?.mensagem || "Erro ao acessar o Dashboard."} (HTTP ${resposta.status})`);
  }
  return resultado.dados;
}

export async function buscarDashboard() {
  return requisitar(API_DASHBOARD);
}

export async function salvarMetas(metas) {
  return requisitar(`${API_DASHBOARD}/metas`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ metas })
  });
}
