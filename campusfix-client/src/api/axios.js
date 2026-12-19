import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:5000/api",
  timeout: 65000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const config = error.config;
    const status = error.response?.status;
    const url = config?.url || "";
    const isAuthEndpoint = url.includes("/auth/login") || url.includes("/auth/register");

    if (status === 401 && !isAuthEndpoint && localStorage.getItem("token")) {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      if (window.location.pathname !== "/login") {
        window.location.assign("/login");
      }
      return Promise.reject(error);
    }

    // Retry idempotent GET requests once if Render free-tier is waking up (502/503 or timeout)
    const isTransient = !error.response || status === 502 || status === 503;
    if (config && config.method === "get" && !config._retried && isTransient) {
      config._retried = true;
      await new Promise((resolve) => setTimeout(resolve, 2500));
      return api(config);
    }

    return Promise.reject(error);
  }
);

export default api;
