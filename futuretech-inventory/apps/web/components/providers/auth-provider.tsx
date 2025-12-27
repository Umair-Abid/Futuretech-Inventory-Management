"use client";

import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";

export type User = {
  id: string;
  name: string;
  email: string;
  role: "admin" | "staff";
  permissions: string[];
};

type AuthState = {
  token: string | null;
  user: User | null;
  loading: boolean;
  login: (token: string, user: User) => void;
  logout: () => void;
  refreshMe: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const t = localStorage.getItem("ft_token");
    const u = localStorage.getItem("ft_user");
    if (t) setToken(t);
    if (u) setUser(JSON.parse(u));
    setLoading(false);
  }, []);

  useEffect(() => {
    api.setToken(token);
  }, [token]);

  const login = (t: string, u: User) => {
    setToken(t);
    setUser(u);
    localStorage.setItem("ft_token", t);
    localStorage.setItem("ft_user", JSON.stringify(u));
  };

  const logout = () => {
    setToken(null);
    setUser(null);
    localStorage.removeItem("ft_token");
    localStorage.removeItem("ft_user");
  };

  const refreshMe = async () => {
    if (!token) return;
    const { data } = await api.client.get("/me");
    const u = data.user as User;
    setUser(u);
    localStorage.setItem("ft_user", JSON.stringify(u));
  };

  const value = useMemo(() => ({ token, user, loading, login, logout, refreshMe }), [token, user, loading]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
