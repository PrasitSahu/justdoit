import React, { useState, useMemo } from 'react';
import { Helmet } from 'react-helmet-async';
import { Mail, Lock, UserPlus, ArrowLeft, Check, X } from 'lucide-react';
import { apiRequest } from '../utils/api';

interface SignupProps {
  onSignupSuccess: () => void;
  onNavigateToLogin: () => void;
}

export const Signup: React.FC<SignupProps> = ({ onSignupSuccess, onNavigateToLogin }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');

  // Password Validation Checks
  const criteria = useMemo(() => {
    return {
      length: password.length >= 8,
      number: /[0-9]/.test(password),
      uppercase: /[A-Z]/.test(password),
      special: /[^A-Za-z0-9]/.test(password),
    };
  }, [password]);

  // Calculated Strength Score: 0 to 4
  const strengthScore = useMemo(() => {
    let score = 0;
    if (criteria.length) score++;
    if (criteria.number) score++;
    if (criteria.uppercase) score++;
    if (criteria.special) score++;
    return score;
  }, [criteria]);

  const strengthLabel = useMemo(() => {
    if (!password) return { text: 'Empty', color: 'bg-neutral-200 dark:bg-neutral-800 text-neutral-400', pct: 'w-0' };
    if (strengthScore <= 1) return { text: 'Weak', color: 'bg-red-500 text-red-500', pct: 'w-1/4' };
    if (strengthScore <= 3) return { text: 'Medium', color: 'bg-amber-500 text-amber-500', pct: 'w-3/4' };
    return { text: 'Strong', color: 'bg-emerald-500 text-emerald-500', pct: 'w-full' };
  }, [password, strengthScore]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password || !confirmPassword) {
      setError('Please fill in all fields.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (strengthScore < 3) {
      setError('Password is too weak. Please meet at least 3 criteria.');
      return;
    }
    setError('');

    try {
      await apiRequest("/v1/auth/register", {
        method: "POST",
        body: JSON.stringify({
          email,
          password,
          first_name: email.split('@')[0],
          last_name: "",
        }),
      });

      onSignupSuccess();
    } catch (err: any) {
      setError(err.message || 'Registration failed. Email might already be registered.');
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#f5f5f7] dark:bg-[#0c0c0e] px-4">
      <Helmet>
        <title>Create Account | JustDoIt</title>
        <meta name="description" content="Sign up for a JustDoIt account to sync tasks, tag managers, and priorities across all your platforms securely." />
      </Helmet>
      <div className="w-full max-w-[420px] bg-white dark:bg-[#16161a] border border-[#e5e5e7] dark:border-[#27272a] rounded-2xl p-8 hover:border-neutral-400 dark:hover:border-neutral-700 transition duration-300">
        
        {/* Brand Header */}
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold tracking-tight text-[#1c1c1e] dark:text-neutral-100 font-sans">
            Just<span className="text-[#4f46e5] dark:text-[#818cf8]">DoIt</span>
          </h1>
          <p className="text-sm font-mono mt-2 text-neutral-500 dark:text-neutral-400">
            Create your workspace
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
            <label className="text-xs font-medium uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
              Password
            </label>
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

          {/* Password Strength Meter */}
          {password && (
            <div className="space-y-2 p-3 bg-neutral-50 dark:bg-neutral-900/50 border border-neutral-200/50 dark:border-neutral-800/50 rounded-xl">
              <div className="flex justify-between items-center text-xs font-mono">
                <span className="text-neutral-500">Password Strength:</span>
                <span className={`font-semibold ${strengthLabel.text === 'Weak' ? 'text-red-500' : strengthLabel.text === 'Medium' ? 'text-amber-500' : 'text-emerald-500'}`}>
                  {strengthLabel.text}
                </span>
              </div>
              
              {/* Strength Bar */}
              <div className="w-full h-1.5 bg-neutral-200 dark:bg-neutral-800 rounded-full overflow-hidden">
                <div className={`h-full ${strengthLabel.color.split(' ')[0]} ${strengthLabel.pct} transition-all duration-300`}></div>
              </div>

              {/* Criteria checklist */}
              <div className="grid grid-cols-2 gap-x-2 gap-y-1 mt-2 text-[10px] font-mono">
                <div className="flex items-center gap-1 text-neutral-500">
                  {criteria.length ? <Check className="h-3 w-3 text-emerald-500" /> : <X className="h-3 w-3 text-neutral-300 dark:text-neutral-700" />}
                  <span>Min 8 chars</span>
                </div>
                <div className="flex items-center gap-1 text-neutral-500">
                  {criteria.number ? <Check className="h-3 w-3 text-emerald-500" /> : <X className="h-3 w-3 text-neutral-300 dark:text-neutral-700" />}
                  <span>Has number</span>
                </div>
                <div className="flex items-center gap-1 text-neutral-500">
                  {criteria.uppercase ? <Check className="h-3 w-3 text-emerald-500" /> : <X className="h-3 w-3 text-neutral-300 dark:text-neutral-700" />}
                  <span>Has uppercase</span>
                </div>
                <div className="flex items-center gap-1 text-neutral-500">
                  {criteria.special ? <Check className="h-3 w-3 text-emerald-500" /> : <X className="h-3 w-3 text-neutral-300 dark:text-neutral-700" />}
                  <span>Has symbol</span>
                </div>
              </div>
            </div>
          )}

          {/* Confirm Password Input */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
              Confirm Password
            </label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-3.5 h-4 w-4 text-neutral-400" />
              <input
                type="password"
                placeholder="••••••••"
                value={confirmPassword}
                onChange={(e) => { setConfirmPassword(e.target.value); setError(''); }}
                className="w-full pl-10 pr-4 py-3 bg-neutral-50 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl focus:outline-none focus:border-[#4f46e5] dark:focus:border-[#818cf8] text-sm text-[#1c1c1e] dark:text-neutral-200"
              />
            </div>
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            className="w-full py-3 px-4 bg-[#4f46e5] hover:bg-[#4338ca] dark:bg-[#818cf8] dark:hover:bg-[#9fa8f9] text-white dark:text-neutral-950 font-medium rounded-xl text-sm transition duration-200 flex items-center justify-center gap-2 cursor-pointer"
          >
            <UserPlus className="h-4 w-4" />
            Sign Up
          </button>
        </form>

        {/* Back Link */}
        <div className="mt-8 text-center text-xs font-mono text-neutral-500">
          <button
            onClick={onNavigateToLogin}
            className="inline-flex items-center gap-1.5 text-neutral-500 dark:text-neutral-400 hover:text-[#4f46e5] dark:hover:text-[#818cf8] transition cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Sign In
          </button>
        </div>

      </div>
    </div>
  );
};
