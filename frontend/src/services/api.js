import axios from 'axios';

const base = (
  import.meta.env.VITE_API_URL || 'http://localhost:3000'
).trim().replace(/\/+$/, '');

// Garante que todas as chamadas passem por /api
export const API_URL = base.endsWith('/api') ? base : `${base}/api`;

const api = axios.create({
  baseURL: API_URL,
});

export default api;