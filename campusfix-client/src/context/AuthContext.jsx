import { createContext, useContext, useState } from "react";
import api from "../api/axios";
import { isBackendUnavailable, mockLoginUser, mockRegisterUser } from "../api/mockStore";

const AuthContext = createContext();
const DEMO_ENABLED = import.meta.env.VITE_DEMO_MODE === "true";

export function useAuth() {
  return useContext(AuthContext);
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem("user");
    try {
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [isDemoMode, setIsDemoMode] = useState(() => DEMO_ENABLED && localStorage.getItem("token") === "demo-jwt-token");

  const saveSession = ({ token, user: nextUser }, demo = false) => {
    localStorage.setItem("token", token);
    localStorage.setItem("user", JSON.stringify(nextUser));
    setUser(nextUser);
    setIsDemoMode(demo);
    return nextUser;
  };

  const login = async (email, password) => {
    try {
      const res = await api.post("/auth/login", { email, password });
      return saveSession(res.data, false);
    } catch (err) {
      if (!DEMO_ENABLED || !isBackendUnavailable(err)) throw err;
      return saveSession(mockLoginUser(email, password), true);
    }
  };

  const register = async (form) => {
    // Only send allow-listed fields expected by backend registerSchema
    const payload = {
      name: form.name,
      email: form.email,
      password: form.password,
      department: form.department,
    };
    try {
      const res = await api.post("/auth/register", payload);
      return saveSession(res.data, false);
    } catch (err) {
      if (!DEMO_ENABLED || !isBackendUnavailable(err)) throw err;
      return saveSession(mockRegisterUser(payload), true);
    }
  };

  const demoLogin = (role = "student") => {
    if (!DEMO_ENABLED) return null;
    const demoUser =
      role === "admin"
        ? {
            id: "demo-admin",
            name: "Dr. Priya Nair",
            email: "admin@campus.edu",
            department: "Campus Maintenance",
            role: "admin",
          }
        : {
            id: "demo-student",
            name: "Aarav Sharma",
            email: "aarav@campus.edu",
            department: "Computer Science",
            role: "student",
          };
    return saveSession({ token: "demo-jwt-token", user: demoUser }, true);
  };

  const logout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setUser(null);
    setIsDemoMode(false);
  };

  return (
    <AuthContext.Provider value={{ user, isDemoMode, demoEnabled: DEMO_ENABLED, login, register, demoLogin, logout }}>
      {children}
    </AuthContext.Provider>
  );
}
