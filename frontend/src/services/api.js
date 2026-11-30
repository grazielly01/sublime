import axios from 'axios';

// No Vercel, usa a URL configurada no ambiente de produção.
// No desenvolvimento local, usa o backend da própria máquina.
export const API_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:3000'
).trim().replace(/\/+$/, '');

const api = axios.create({
  baseURL: API_URL,
});

export default api;