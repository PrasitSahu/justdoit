import { useState, useEffect } from "react";
import { Routes, Route, Navigate, useNavigate } from "react-router-dom";
import { Landing } from "./components/Landing";
import { Login } from "./components/Login";
import { Signup } from "./components/Signup";
import { Home } from "./components/Home";
import { setAccessToken, apiRequest } from "./utils/api";

function App() {
  const navigate = useNavigate();

  const [user, setUser] = useState<{
    email: string;
    name: string;
    isGuest?: boolean;
  } | null>(() => {
    const savedUser = localStorage.getItem("user");
    return savedUser ? JSON.parse(savedUser) : null;
  });

  const [darkMode, setDarkMode] = useState<boolean>(() => {
    const savedMode = localStorage.getItem("dark_mode");
    if (savedMode) return savedMode === "true";
    return window.matchMedia("(prefers-color-scheme: dark)").matches;
  });

  // Apply dark mode styling to document html element
  useEffect(() => {
    const root = window.document.documentElement;
    if (darkMode) {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
    localStorage.setItem("dark_mode", String(darkMode));
  }, [darkMode]);

  // Load tokens on mount
  useEffect(() => {
    const token = localStorage.getItem("access_token");
    if (token) setAccessToken(token);
  }, []);

  // Auto logout on unauthorized API event (session expired)
  useEffect(() => {
    const handleUnauthorized = () => {
      handleLogout();
    };
    window.addEventListener("api-unauthorized", handleUnauthorized);
    return () =>
      window.removeEventListener("api-unauthorized", handleUnauthorized);
  }, []);

  const handleLoginSuccess = (
    loggedInUser: { email: string; name: string; isGuest?: boolean },
    accessToken?: string,
    refreshToken?: string,
  ) => {
    setUser(loggedInUser);
    localStorage.setItem("user", JSON.stringify(loggedInUser));
    if (accessToken) {
      setAccessToken(accessToken);
      localStorage.setItem("access_token", accessToken);
    }
    if (refreshToken) {
      localStorage.setItem("refresh_token", refreshToken);
    }
    navigate("/home");
  };

  const handleSignupSuccess = () => {
    alert(
      "Account created successfully! Please sign in with your credentials.",
    );
    navigate("/login");
  };

  const handleLogout = async () => {
    const rToken = localStorage.getItem("refresh_token");
    if (user && !user.isGuest && rToken) {
      try {
        await apiRequest("/v1/auth/logout", {
          method: "POST",
          body: JSON.stringify({ refresh_token: rToken }),
        });
      } catch (err) {
        console.warn("Logout endpoint failed:", err);
      }
    }

    setUser(null);
    setAccessToken(null);
    localStorage.removeItem("user");
    localStorage.removeItem("access_token");
    localStorage.removeItem("refresh_token");
    navigate("/login");
  };

  return (
    <Routes>
      <Route
        path="/"
        element={
          <Landing
            user={user}
            onNavigateToHome={() => navigate("/home")}
            onNavigateToLogin={() => navigate("/login")}
            onNavigateToSignup={() => navigate("/signup")}
            onContinueAsGuest={() =>
              handleLoginSuccess({
                email: "guest@justdoit.app",
                name: "Guest User",
                isGuest: true,
              })
            }
          />
        }
      />

      <Route
        path="/login"
        element={
          <Login
            onLoginSuccess={handleLoginSuccess}
            onNavigateToSignup={() => navigate("/signup")}
          />
        }
      />

      <Route
        path="/signup"
        element={
          <Signup
            onSignupSuccess={handleSignupSuccess}
            onNavigateToLogin={() => navigate("/login")}
          />
        }
      />

      <Route
        path="/home"
        element={
          user ? (
            <Home
              user={user}
              onLogout={handleLogout}
              darkMode={darkMode}
              setDarkMode={setDarkMode}
            />
          ) : (
            <Navigate to="/login" replace />
          )
        }
      />

      {/* Catch-all fallback redirect */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default App;
