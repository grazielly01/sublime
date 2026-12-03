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

// Envia o JWT somente para a API configurada do Sublime.
export function urlDaApi(url) {
  const destino = new URL(url, window.location.href);
  const baseApi = new URL(API_URL, window.location.href);

  return destino.origin === baseApi.origin &&
    (destino.pathname === baseApi.pathname ||
      destino.pathname.startsWith(baseApi.pathname + '/'));
}

export async function fetchAutenticado(url, options = {}) {
  if (!urlDaApi(url)) {
    throw new Error('Endereço da API inválido.');
  }

  const token = obterToken();
  const headers = new Headers(options.headers || {});

  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const resposta = await fetch(url, {
    cache: 'no-store',
    ...options,
    headers,
    redirect: 'error'
  });

  if (resposta.status === 401 && token && obterToken() === token) {
    encerrarSessao();
    window.location.replace('/login');
  }

  return resposta;
}

export async function requisicaoJson(caminho, metodo = 'GET', corpo) {
  const resposta = await fetchAutenticado(`${API_URL}${caminho}`, {
    method: metodo,
    ...(corpo === undefined ? {} : {
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(corpo)
    }),
    cache: 'no-store'
  });

  const dados = await resposta.json().catch(() => null);

  if (!resposta.ok) {
    throw new Error(
      dados?.error ||
      dados?.mensagem ||
      `Erro HTTP ${resposta.status}`
    );
  }

  return dados;
}

export async function autenticarConta(caminho, corpo) {
  const resposta = await fetch(`${API_URL}/auth/${caminho}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(corpo),
    redirect: 'error'
  });

  const dados = await resposta.json().catch(() => null);

  if (!resposta.ok) {
    throw new Error(dados?.error || `Erro HTTP ${resposta.status}`);
  }

  if (!dados?.token || !dados?.usuario?.fabrica?.id_fabrica) {
    throw new Error('Resposta de autenticação inválida.');
  }

  salvarSessao(dados.token, dados.usuario);

  return dados;
}

export function nomeFabricaSessao() {
  return obterUsuarioSessao()?.fabrica?.nome_fabrica || '';
}

export function notificarFotoPerfil() {
  window.dispatchEvent(new Event('sublime-perfil-alterado'));
}

export async function requisicaoPerfil(caminho = '', metodo = 'GET', corpo) {
  const headers = {
    Accept: 'application/json',
    ...obterHeadersAutenticacao()
  };

  // Envia diretamente os bytes da foto.
  if (corpo instanceof Blob) {
    headers['Content-Type'] = corpo.type;
  }

  const resposta = await fetchAutenticado(
    `${API_URL}/usuarios/perfil${caminho}`,
    {
      method: metodo,
      headers,
      ...(corpo === undefined ? {} : { body: corpo }),
      cache: 'no-store'
    }
  );

  const dados = await resposta.json().catch(() => null);

  if (!resposta.ok) {
    throw new Error(
      dados?.error || 'Erro ao acessar o perfil.'
    );
  }

  return dados;
}

export default api;