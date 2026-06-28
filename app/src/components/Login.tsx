import React, { useState, useEffect } from 'react';
import { Helmet } from 'react-helmet-async';
import { Mail, Lock, LogIn } from 'lucide-react';
import { apiRequest, setAccessToken } from '../utils/api';

interface LoginProps {
  onLoginSuccess: (
    user: { email: string; name: string; isGuest?: boolean },
    accessToken?: string,
    refreshToken?: string
  ) => void;
  onNavigateToSignup: () => void;
}

export const Login: React.FC<LoginProps> = ({ onLoginSuccess, onNavigateToSignup }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isGoogleLoaded, setIsGoogleLoaded] = useState(false);

  const client_id = import.meta.env.VITE_GOOGLE_CLIENT_ID || "";

  // Check if Google SDK is loaded
  useEffect(() => {
    if (!client_id) return;
    const checkGoogle = setInterval(() => {
      if ((window as any).google?.accounts?.id) {
        setIsGoogleLoaded(true);
        clearInterval(checkGoogle);
      }
    }, 100);
    return () => clearInterval(checkGoogle);
  }, [client_id]);

  // Initialize and render Google button when SDK is ready
  useEffect(() => {
    if (isGoogleLoaded && client_id) {
      (window as any).google.accounts.id.initialize({
        client_id: client_id,
        callback: async (response: any) => {
          setError('');
          try {
            const res = await apiRequest<{ access_token: string; refresh_token: string; expires_in: number }>("/v1/auth/google", {
              method: "POST",
              body: JSON.stringify({ id_token: response.credential }),
            });

            setAccessToken(res.access_token);

            const profile = await apiRequest<{ id: string; email: string; first_name?: string; last_name?: string }>("/v1/users/me");
            const name = profile.first_name || profile.email.split('@')[0];

            onLoginSuccess({ email: profile.email, name }, res.access_token, res.refresh_token);
          } catch (err: any) {
            setError(err.message || 'Google Sign-In failed to authenticate with backend.');
          }
        }
      });

      const btnContainer = document.getElementById("google-signin-btn");
      if (btnContainer) {
        (window as any).google.accounts.id.renderButton(
          btnContainer,
          { 
            theme: "outline", 
            size: "large", 
            width: btnContainer.clientWidth || 356,
            text: "signin_with",
            shape: "rectangular"
          }
        );
      }
    }
  }, [isGoogleLoaded, client_id, onLoginSuccess]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      setError('Please fill in all fields.');
      return;
    }
    setError('');

    try {
      const res = await apiRequest<{ access_token: string; refresh_token: string; expires_in: number }>("/v1/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });

      setAccessToken(res.access_token);

      const profile = await apiRequest<{ id: string; email: string; first_name?: string; last_name?: string }>("/v1/users/me");
      const name = profile.first_name || email.split('@')[0];

      onLoginSuccess({ email: email, name }, res.access_token, res.refresh_token);
    } catch (err: any) {
      setError(err.message || 'Login failed. Please check your credentials.');
    }
  };

  const handleGuestLogin = () => {
    onLoginSuccess({ email: 'guest@justdoit.app', name: 'Guest User', isGuest: true });
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#f5f5f7] dark:bg-[#0c0c0e] px-4">
      <Helmet>
        <title>Sign In | JustDoIt</title>
        <meta name="description" content="Sign in to your JustDoIt secure cloud workspace to sync tasks and tags across your devices." />
      </Helmet>
      <div className="w-full max-w-[420px] bg-white dark:bg-[#16161a] border border-[#e5e5e7] dark:border-[#27272a] rounded-2xl p-8 hover:border-neutral-400 dark:hover:border-neutral-700 transition duration-300">
        
        {/* Brand Header */}
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold tracking-tight text-[#1c1c1e] dark:text-neutral-100 font-sans">
            Just<span className="text-[#4f46e5] dark:text-[#818cf8]">DoIt</span>
          </h1>
          <p className="text-sm font-mono mt-2 text-neutral-500 dark:text-neutral-400">
            A premium todo organizer
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          {error && (
            <div className="p-3 text-xs font-mono text-red-600 bg-red-50 dark:bg-red-950/20 dark:text-red-400 border border-red-200 dark:border-red-900/30 rounded-xl">
              {error}
            </div>
          )}

          {/* Email Input */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
              Email Address
            </label>
            <div className="relative">
              <Mail className="absolute left-3.5 top-3.5 h-4 w-4 text-neutral-400" />
              <input
                type="email"
                placeholder="you@domain.com"
                value={email}
                onChange={(e) => { setEmail(e.target.value); setError(''); }}
                className="w-full pl-10 pr-4 py-3 bg-neutral-50 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl focus:outline-none focus:border-[#4f46e5] dark:focus:border-[#818cf8] text-sm text-[#1c1c1e] dark:text-neutral-200"
              />
            </div>
          </div>

          {/* Password Input */}
          <div className="space-y-1.5">
            <div className="flex justify-between items-center">
              <label className="text-xs font-medium uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                Password
              </label>
            </div>
            <div className="relative">
              <Lock className="absolute left-3.5 top-3.5 h-4 w-4 text-neutral-400" />
              <input
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => { setPassword(e.target.value); setError(''); }}
                className="w-full pl-10 pr-4 py-3 bg-neutral-50 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl focus:outline-none focus:border-[#4f46e5] dark:focus:border-[#818cf8] text-sm text-[#1c1c1e] dark:text-neutral-200"
              />
            </div>
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            className="w-full py-3 px-4 bg-[#4f46e5] hover:bg-[#4338ca] dark:bg-[#818cf8] dark:hover:bg-[#9fa8f9] text-white dark:text-neutral-950 font-medium rounded-xl text-sm transition duration-200 flex items-center justify-center gap-2 cursor-pointer"
          >
            <LogIn className="h-4 w-4" />
            Sign In
          </button>
        </form>

        {/* Divider */}
        <div className="relative flex py-5 items-center">
          <div className="flex-grow border-t border-neutral-200 dark:border-neutral-800"></div>
          <span className="flex-shrink mx-4 text-xs font-mono uppercase text-neutral-400 dark:text-neutral-500">Or</span>
          <div className="flex-grow border-t border-neutral-200 dark:border-neutral-800"></div>
        </div>

        {/* Social & Guest buttons */}
        <div className="space-y-3">
          {client_id && (
            isGoogleLoaded ? (
              <div id="google-signin-btn" className="flex justify-center w-full overflow-hidden rounded-xl border border-neutral-200 dark:border-neutral-800" style={{ height: "46px" }} />
            ) : (
              <div className="flex items-center justify-center w-full bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl text-sm font-medium text-neutral-400 dark:text-neutral-500 py-3 animate-pulse" style={{ height: "46px" }}>
                Loading Google Sign-In...
              </div>
            )
          )}

          <button
            onClick={handleGuestLogin}
            type="button"
            className="w-full py-3 px-4 bg-neutral-50 hover:bg-neutral-100 dark:bg-neutral-950 dark:hover:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl text-sm font-medium text-neutral-600 dark:text-neutral-400 transition duration-200 cursor-pointer"
          >
            Continue as Guest
          </button>
        </div>

        {/* Footer Link */}
        <div className="mt-8 text-center text-xs font-mono text-neutral-500">
          Don't have an account?{' '}
          <button
            onClick={onNavigateToSignup}
            className="text-[#4f46e5] dark:text-[#818cf8] hover:underline font-medium cursor-pointer"
          >
            Sign Up
          </button>
        </div>

      </div>
    </div>
  );
};
