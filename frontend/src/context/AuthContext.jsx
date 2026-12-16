import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { fetchCurrentAdmin, loginAdmin } from "../api/client";

const TOKEN_KEY = "pharmatalent_admin_token";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [admin, setAdmin] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadSession = useCallback(async () => {
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token) {
      setAdmin(null);
      setLoading(false);
      return;
    }
    try {
      const profile = await fetchCurrentAdmin();
      setAdmin(profile);
    } catch {
      localStorage.removeItem(TOKEN_KEY);
      setAdmin(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSession();
  }, [loadSession]);

  const login = async (username, password) => {
    const data = await loginAdmin({ username, password });
    localStorage.setItem(TOKEN_KEY, data.access_token);
    setAdmin(data.admin);
    return data.admin;
  };

  const logout = () => {
    localStorage.removeItem(TOKEN_KEY);
    setAdmin(null);
  };

  const updateAdminState = (updatedAdmin) => {
    setAdmin(updatedAdmin);
  };

  const updateToken = (newToken) => {
    if (newToken) {
      localStorage.setItem(TOKEN_KEY, newToken);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        admin,
        loading,
        isAuthenticated: Boolean(admin),
        login,
        logout,
        refreshAdmin: loadSession,
        updateAdminState,
        updateToken,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}
