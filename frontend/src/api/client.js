import axios from "axios";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "";

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
});

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem("pharmatalent_admin_token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      const isLoginRequest = error.config?.url?.includes("/api/auth/login");
      if (!isLoginRequest) {
        localStorage.removeItem("pharmatalent_admin_token");
      }
    }
    return Promise.reject(error);
  }
);

export const registerCandidate = async (formData) => {
  const response = await apiClient.post("/api/candidates/register", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return response.data;
};

export const loginAdmin = async (credentials) => {
  const response = await apiClient.post("/api/auth/login", credentials);
  return response.data;
};

export const verifyMfaCode = async (payload) => {
  const response = await apiClient.post("/api/auth/verify-mfa", payload);
  return response.data;
};

export const logoutAdminSession = async () => {
  const response = await apiClient.post("/api/auth/logout");
  return response.data;
};

export const fetchCurrentAdmin = async () => {
  const response = await apiClient.get("/api/auth/me");
  return response.data;
};

export const forgotAdminPassword = async (payload) => {
  const response = await apiClient.post("/api/auth/forgot-password", payload);
  return response.data;
};

export const resetAdminPassword = async (payload) => {
  const response = await apiClient.post("/api/auth/reset-password", payload);
  return response.data;
};

export const fetchAdminProfile = async () => {
  const response = await apiClient.get("/api/admin/profile");
  return response.data;
};

export const updateAdminProfile = async (payload) => {
  const response = await apiClient.put("/api/admin/profile", payload);
  return response.data;
};

export const changeAdminPassword = async (payload) => {
  const response = await apiClient.post("/api/admin/change-password", payload);
  return response.data;
};

export const fetchAdminUsers = async () => {
  const response = await apiClient.get("/api/admin/users");
  return response.data;
};

export const createAdminUser = async (payload) => {
  const response = await apiClient.post("/api/admin/create", payload);
  return response.data;
};

export const updateAdminUser = async (id, payload) => {
  const response = await apiClient.put(`/api/admin/users/${id}`, payload);
  return response.data;
};

export const deleteAdminUser = async (id) => {
  const response = await apiClient.delete(`/api/admin/users/${id}`);
  return response.data;
};

export const revokeAdminSession = async (id) => {
  const response = await apiClient.post(`/api/admin/users/${id}/revoke-session`);
  return response.data;
};

export const fetchSecuritySettings = async () => {
  const response = await apiClient.get("/api/admin/security-settings");
  return response.data;
};

export const updateSecuritySettings = async (payload) => {
  const response = await apiClient.put("/api/admin/security-settings", payload);
  return response.data;
};

export const fetchActivityLogs = async (params) => {
  const response = await apiClient.get("/api/admin/activity-logs", { params });
  return response.data;
};

export const updateCandidateStatus = async (id, payload) => {
  const response = await apiClient.patch(`/api/admin/candidates/${id}/status`, payload);
  return response.data;
};

export const fetchDashboardStats = async () => {
  const response = await apiClient.get("/api/admin/stats");
  return response.data;
};

export const fetchCandidates = async (params) => {
  const response = await apiClient.get("/api/admin/candidates", { params });
  return response.data;
};

export const fetchCandidateDetail = async (id) => {
  const response = await apiClient.get(`/api/admin/candidates/${id}`);
  return response.data;
};

export const updateCandidate = async (id, payload) => {
  const response = await apiClient.put(`/api/admin/candidates/${id}`, payload);
  return response.data;
};

export const deleteCandidate = async (id) => {
  await apiClient.delete(`/api/admin/candidates/${id}`);
};

export const retryCandidateSheetsSync = async (id) => {
  const response = await apiClient.post(`/api/admin/candidates/${id}/sync-sheets`);
  return response.data;
};

export const downloadCandidateResume = async (id, fallbackFilename = "resume.pdf") => {
  const response = await apiClient.get(`/api/admin/candidates/${id}/resume`, {
    responseType: "blob",
  });
  const disposition = response.headers["content-disposition"];
  let filename = fallbackFilename;
  if (disposition) {
    const match = disposition.match(/filename="?([^"]+)"?/i);
    if (match?.[1]) {
      filename = match[1];
    }
  }
  const url = window.URL.createObjectURL(new Blob([response.data], { type: "application/pdf" }));
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", filename);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
};

export const exportCandidatesFile = async (format, params) => {
  const response = await apiClient.get("/api/admin/candidates/export", {
    params: { ...params, format },
    responseType: "blob",
  });
  const ext = format === "xlsx" ? "xlsx" : "csv";
  const url = window.URL.createObjectURL(new Blob([response.data]));
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", `candidates_export.${ext}`);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
};

export default apiClient;
