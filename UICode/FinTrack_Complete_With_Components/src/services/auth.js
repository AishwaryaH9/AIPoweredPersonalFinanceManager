
import React, { createContext, useContext, useState } from 'react';
import API from './api';
const AuthContext = createContext();

export function AuthProvider({ children }) {
  const [token, setToken] = useState(localStorage.getItem('ft_token'));
  const [user, setUser] = useState(JSON.parse(localStorage.getItem('ft_user')||'null'));

  const login = async (email, password) => {
    const res = await API.post('/auth/login',{email,password});
    localStorage.setItem('ft_token', res.data.token);
    localStorage.setItem('ft_user', JSON.stringify(res.data.user));
    setToken(res.data.token);
    setUser(res.data.user);
  };
  const signup = async (payload) => {
    const res = await API.post('/auth/signup', payload);
    localStorage.setItem('ft_token', res.data.token);
    setToken(res.data.token);
  };
  const logout = () => {
    localStorage.removeItem('ft_token'); localStorage.removeItem('ft_user');
    setToken(null); setUser(null);
  };
  return <AuthContext.Provider value={{token,user,login,signup,logout}}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
