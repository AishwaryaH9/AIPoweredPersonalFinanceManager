import axios from 'axios';
const API = axios.create({ baseURL: 'http://127.0.0.1:5000' });

API.interceptors.request.use((config) => {
  const token = localStorage.getItem('ft_token');
  if (token) config.headers['Authorization'] = `Bearer ${token}`;
  return config;
});
export default API;

/*
 Helper: tryCall - calls API and returns fallback on network error
 Usage: import { tryCall } from './api'; await tryCall(() => API.get('/transactions/1'), fallbackValue);
*/
export async function tryCall(fn, fallback=null){
  try{
    const res = await fn();
    return res;
  }catch(e){
    // network or server error - return a pseudo response for UI demo
    return { data: fallback };
  }
}