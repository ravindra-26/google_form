import { createContext, useCallback, useContext, useEffect, useState } from "react";
import {
  fetchCurrentAdmin,
  loginAdmin,
  logoutAdminSession,
  verifyMfaCode,
} from "../api/client";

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
    if (!data.mfa_required && data.access_token) {
      localStorage.setItem(TOKEN_KEY, data.access_token);
      setAdmin(data.admin);
    }
    return data;
  };

  const verifyMfa = async (challenge_token, otp_code) => {
    const data = await verifyMfaCode({ challenge_token, otp_code });
    if (data.access_token) {
      localStorage.setItem(TOKEN_KEY, data.access_token);
      setAdmin(data.admin);
    }
    return data;
  };

  const logout = async () => {
    try {
      if (localStorage.getItem(TOKEN_KEY)) {
        await logoutAdminSession();
      }
    } catch {
      // Best-effort server logout
    } finally {
      localStorage.removeItem(TOKEN_KEY);
      setAdmin(null);
    }
  };

  const updateAdminState = (updatedAdmin) => {
    setAdmin(updatedAdmin);
  };

  const updateToken = (newToken) => {
    if (newToken) {
      localStorage.setItem(TOKEN_KEY, newToken);
    }
  };

  const role = admin?.role || null;
  const isOwner = role === "OWNER";
  const isManagerOrOwner = role === "OWNER" || role === "MANAGER_ADMIN";

  return (
    <AuthContext.Provider
      value={{
        admin,
        role,
        isOwner,
        isManagerOrOwner,
        loading,
        isAuthenticated: Boolean(admin),
        login,
        verifyMfa,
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
