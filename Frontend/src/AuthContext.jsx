import { createContext, useContext, useState } from "react";
import { getStoredAuth, setStoredAuth, clearStoredAuth } from "./api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const initial = getStoredAuth();
  const [token, setToken] = useState(initial.token);
  const [user, setUser] = useState(initial.user);

  const loginUser = (newToken, email, userType) => {
    const nextUser = { email, user_type: userType };
    setStoredAuth(newToken, nextUser);
    setToken(newToken);
    setUser(nextUser);
  };

  const logoutUser = () => {
    clearStoredAuth();
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ token, user, loginUser, logoutUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
