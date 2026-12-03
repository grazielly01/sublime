import axios from 'axios';

const base = (
  import.meta.env.VITE_API_URL || 'http://localhost:3000'
).trim().replace(/\/+$/, '');

// Garante que todas as chamadas passem por /api
export const API_URL = base.endsWith('/api') ? base : `${base}/api`;

const CHAVE_TOKEN = 'sublime_token';
const CHAVE_USUARIO = 'sublime_usuario';

const api = axios.create({
  baseURL: API_URL,
});

// Obtém o token da sessão atual.
export function obterToken() {
  return sessionStorage.getItem(CHAVE_TOKEN);
}

// Obtém as informações do usuário da sessão atual.
export function obterUsuarioSessao() {
  try {
    const usuario = sessionStorage.getItem(CHAVE_USUARIO);

    return usuario ? JSON.parse(usuario) : null;
  } catch {
    return null;
  }
}

// Armazena a sessão após o login ou cadastro.
export function salvarSessao(token, usuario) {
  sessionStorage.setItem(CHAVE_TOKEN, token);
  sessionStorage.setItem(CHAVE_USUARIO, JSON.stringify(usuario));
}

// Encerra a sessão armazenada no navegador.
export function encerrarSessao() {
  sessionStorage.removeItem(CHAVE_TOKEN);
  sessionStorage.removeItem(CHAVE_USUARIO);
}

// Retorna o cabeçalho utilizado nas requisições autenticadas.
export function obterHeadersAutenticacao() {
  const token = obterToken();

  if (!token) {
    return {};
  }

  return {
    Authorization: `Bearer ${token}`
  };
}

// Adiciona automaticamente o JWT nas requisições do Axios.
api.interceptors.request.use((config) => {
  const token = obterToken();

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

export function notificarFotoPerfil() {
  window.dispatchEvent(new Event('sublime-perfil-alterado'));
}

export async function requisicaoPerfil(caminho = '', metodo = 'GET', corpo) {
  const resposta = await fetch(`${API_URL}/usuarios/perfil${caminho}`, {
    method: metodo,
    headers: {
      Accept: 'application/json',
      ...obterHeadersAutenticacao()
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