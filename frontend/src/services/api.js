import axios from 'axios';

const base = (
  import.meta.env.VITE_API_URL || 'http://localhost:3000'
).trim().replace(/\/+$/, '');

// Garante que todas as chamadas passem por /api
export const API_URL = base.endsWith('/api') ? base : `${base}/api`;

const api = axios.create({
  baseURL: API_URL,
});

export function notificarFotoPerfil() {
  window.dispatchEvent(new Event('sublime-perfil-alterado'));
}

export async function requisicaoPerfil(caminho = '', metodo = 'GET', corpo) {
  const resposta = await fetch(`${API_URL}/usuarios/perfil${caminho}`, {
    method: metodo,
    headers: {
      Accept: 'application/json'
    },
    ...(corpo === undefined ? {} : { body: corpo }),
    cache: 'no-store'
  });

  const dados = await resposta.json();

  if (!resposta.ok) {
    throw new Error(dados.error || 'Erro ao acessar o perfil.');
  }

  return dados;
}

export default api;