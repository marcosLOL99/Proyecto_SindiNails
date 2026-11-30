import { createContext, useContext } from "react";

// La sesión que comparte AuthProvider (AuthContext.jsx).
export const AuthContext = createContext(null);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth debe ser usado dentro de un AuthProvider");
  }
  return context;
};
