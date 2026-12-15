import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { useNavigate } from "react-router";
import {
  fetchCurrentUser,
  getStoredToken,
  loginRequest,
  setStoredToken,
  setUnauthorizedHandler,
} from "../lib/api.js";

// Trade-off: we store the JWT in sessionStorage instead of localStorage or memory.
// Unlike memory-only state, sessionStorage survives page refreshes inside the same tab;
// unlike localStorage, it clears automatically when the tab is closed on shared desks.
const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const navigate = useNavigate();
  const [token, setToken] = useState(() => getStoredToken());
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(() => Boolean(getStoredToken()));
  const [sessionMessage, setSessionMessage] = useState("");

  const handleSessionExpired = useCallback(() => {
    setStoredToken(null);
    setToken(null);
    setUser(null);
    setSessionMessage("Your session has expired. Please sign in again.");
    navigate("/login", { replace: true });
  }, [navigate]);

  useEffect(() => {
    setUnauthorizedHandler(handleSessionExpired);
    return () => setUnauthorizedHandler(null);
  }, [handleSessionExpired]);

  useEffect(() => {
    const existingToken = getStoredToken();
    if (!existingToken) {
      setLoading(false);
      return;
    }

    let active = true;
    fetchCurrentUser()
      .then((data) => {
        if (active) {
          setUser(data.user);
          setToken(existingToken);
        }
      })
      .catch(() => {
        // 401 is handled by handleSessionExpired; on other failures avoid getting stuck loading.
        if (active) {
          setUser(null);
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (email, password) => {
    const data = await loginRequest(email, password);
    setStoredToken(data.token);
    setToken(data.token);
    setUser(data.user);
    setSessionMessage("");
    return data.user;
  }, []);

  const logout = useCallback(() => {
    setStoredToken(null);
    setToken(null);
    setUser(null);
    setSessionMessage("");
    navigate("/login", { replace: true });
  }, [navigate]);

  const clearSessionMessage = useCallback(() => {
    setSessionMessage("");
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        sessionMessage,
        login,
        logout,
        clearSessionMessage,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return ctx;
}
