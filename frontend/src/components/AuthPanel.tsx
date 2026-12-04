import { AtelierMediaReveal, AtelierTextReveal } from './holographic/AtelierChoreography';
import { useState, type FormEvent } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Lock, ChevronDown, AlertCircle, CheckCircle2, Eye, EyeOff } from 'lucide-react';
import { loginUser, registerUser } from '../services/apiClient';
import type { SystemHealthResponse, UserProfile } from '../types/forensics';

interface Props {
  health: SystemHealthResponse | null;
  onAuthenticated: (user: UserProfile) => void;
}

export function AuthPanel({ health, onAuthenticated }: Props) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [privacyExpanded, setPrivacyExpanded] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res =
        mode === 'login'
          ? await loginUser(email.trim(), password)
          : await registerUser(email.trim(), username.trim(), password);
      onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to verify analyst credentials');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#111815] text-[#F1E9D8] atelier-grain flex items-center justify-center p-6">
      <div className="max-w-5xl w-full grid grid-cols-1 lg:grid-cols-12 rounded-3xl overflow-hidden atelier-panel">
        {/* Left Column: Cropped Optical Lens Art Plate & Privacy Assurance */}
        <div className="lg:col-span-6 bg-[#141C19] p-7 lg:p-9 border-b lg:border-b-0 lg:border-r border-[#C9A96E]/20 flex flex-col justify-between space-y-6">
          <div className="space-y-3">
            <div>
              <button
                type="button"
                onClick={() => window.location.assign('/')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1A2420] border border-[#C9A96E]/35 text-xs font-mono-code text-[#C9A96E] hover:border-[#9CC9B5] hover:text-[#9CC9B5] transition cursor-pointer"
              >
                &larr; Back to Home
              </button>
            </div>
            <p className="text-[11px] font-mono-code uppercase tracking-[0.2em] text-[#C9A96E]">
              Analyst Access // Studio Vault
            </p>
            <h1 className="font-editorial text-3xl text-[#F1E9D8] leading-snug">
              Enter your private investigation room.
            </h1>
            <p className="text-xs text-[#A7AEA1] leading-relaxed">
              Investigations, uploaded artifacts, and SHA-256 chain-of-custody logs are scoped strictly to your authenticated analyst account.
            </p>
          </div>

          <div className="relative rounded-2xl overflow-hidden border border-[#C9A96E]/35 bg-[#0B100E] shadow-[0_20px_50px_rgba(0,0,0,0.65)] group">
            <img
              src="/atelier/07-login-cyber-forensics-aperture-edited.png"
              alt="Cyber Forensics Aperture & Biometric QR Scanner"
              className="w-full max-h-[520px] aspect-[3/4] object-contain mx-auto block transition-transform duration-700 group-hover:scale-[1.02]"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B100E]/75 via-transparent to-transparent" />
            <span className="absolute bottom-3 left-3 px-2.5 py-1 rounded-md bg-[#0D1311]/90 border border-[#9CC9B5]/40 text-[10px] font-mono-code text-[#9CC9B5]">
              BIOMETRIC &amp; QR APERTURE // SHA-256 SEALED
            </span>
          </div>

          {/* Expandable "Workspace is private" Seal */}
          <div className="rounded-xl bg-[#1A2420] border border-[#C9A96E]/30 p-3.5">
            <button
              type="button"
              onClick={() => setPrivacyExpanded((prev) => !prev)}
              aria-expanded={privacyExpanded}
              className="w-full flex items-center justify-between text-left text-xs font-medium text-[#F1E9D8] cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <Lock className="w-3.5 h-3.5 text-[#9CC9B5]" />
                <span>Workspace is private</span>
              </span>
              <ChevronDown
                className={`w-4 h-4 text-[#C9A96E] transition-transform ${
                  privacyExpanded ? 'rotate-180' : ''
                }`}
              />
            </button>

            <AnimatePresence initial={false}>
              {privacyExpanded && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.18 }}
                  className="overflow-hidden"
                >
                  <ul className="pt-3 mt-2.5 border-t border-[#C9A96E]/15 space-y-1.5 text-[11px] text-[#A7AEA1]">
                    <li>&bull; Passwords hashed with salted PBKDF2-SHA256 before persistence.</li>
                    <li>&bull; Evidence files isolated on disk by UUIDv4 key with ownership checks on every API route.</li>
                    <li>
                      &bull; External AI synthesis:{' '}
                      <strong className="text-[#F1E9D8]">
                        {health?.ai_subsystem.enabled ? 'Enabled (Opt-In Consent Required)' : 'Disabled (100% Local Deterministic Mode)'}
                      </strong>
                    </li>
                  </ul>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Right Column: Warm Paper-Toned Form Panel */}
        <div className="lg:col-span-6 p-7 lg:p-10 flex flex-col justify-between bg-[#1A2420]">
          <div className="space-y-6">
            <div>
              <h2 className="font-editorial text-2xl text-[#F1E9D8]">Analyst access</h2>
              <p className="text-xs text-[#A7AEA1] mt-1">
                Sign in to resume an existing case dossier or register a new analyst profile.
              </p>
            </div>

            {/* Sliding Underline Mode Switch */}
            <div className="flex border-b border-[#C9A96E]/20">
              {(['login', 'register'] as const).map((tab) => {
                const active = mode === tab;
                return (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => {
                      setMode(tab);
                      setError(null);
                    }}
                    className={`relative pb-2.5 px-4 text-xs font-semibold transition cursor-pointer ${
                      active ? 'text-[#F1E9D8]' : 'text-[#A7AEA1] hover:text-[#F1E9D8]'
                    }`}
                  >
                    {tab === 'login' ? 'Sign in' : 'Create account'}
                    {active && (
                      <motion.span
                        layoutId="authUnderline"
                        transition={{ duration: 0.18 }}
                        className="absolute bottom-0 inset-x-0 h-[2px] bg-[#C9A96E]"
                      />
                    )}
                  </button>
                );
              })}
            </div>

            {error && (
              <div
                role="alert"
                className="p-3 rounded-xl bg-[#E77B68]/15 border border-[#E77B68]/50 text-[#F1E9D8] text-xs flex items-start gap-2"
              >
                <AlertCircle className="w-4 h-4 text-[#E77B68] shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <AtelierTextReveal order={1}><form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
              <div>
                <label htmlFor="analyst-email" className="block text-xs font-medium text-[#F1E9D8] mb-1.5">
                  Analyst email
                </label>
                <input
                  id="analyst-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="analyst@forensic.studio"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#111815] border border-[#C9A96E]/30 text-sm text-[#F1E9D8] focus:border-[#9CC9B5] focus:outline-none"
                />
              </div>

              <AnimatePresence initial={false}>
                {mode === 'register' && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.18 }}
                    className="overflow-hidden"
                  >
                    <label htmlFor="analyst-username" className="block text-xs font-medium text-[#F1E9D8] mb-1.5">
                      Callsign / Username
                    </label>
                    <input
                      id="analyst-username"
                      type="text"
                      required={mode === 'register'}
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="analyst_zero"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#111815] border border-[#C9A96E]/30 text-sm text-[#F1E9D8] focus:border-[#9CC9B5] focus:outline-none"
                    />
                  </motion.div>
                )}
              </AnimatePresence>

              <div>
                <label htmlFor="analyst-password" className="block text-xs font-medium text-[#F1E9D8] mb-1.5">
                  Passphrase
                </label>
                <input
                  id="analyst-password"
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#111815] border border-[#C9A96E]/30 text-sm text-[#F1E9D8] focus:border-[#9CC9B5] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 rounded-xl bg-[#C9A96E] hover:bg-[#d7b87e] active:translate-y-[1px] text-[#111815] font-semibold text-sm transition cursor-pointer disabled:opacity-60"
              >
                {submitting
                  ? 'Checking access…'
                  : mode === 'login'
                    ? 'Enter investigation studio'
                    : 'Create analyst profile'}
              </button>
            </form></AtelierTextReveal>
          </div>

          {/* Plain-Language System Status Row */}
          <div className="pt-6 mt-6 border-t border-[#C9A96E]/20 flex items-center justify-between text-xs text-[#A7AEA1]">
            <span className="flex items-center gap-2">
              <CheckCircle2
                className={`w-4 h-4 ${
                  health?.status === 'ok' ? 'text-[#9CC9B5]' : 'text-[#C9A96E]'
                }`}
              />
              <span>
                {health?.status === 'ok'
                  ? 'Backend & MySQL 8.0 database connected'
                  : 'Connect backend server on port 8000 to sign in'}
              </span>
            </span>
            <span className="font-mono-code text-[11px] text-[#C9A96E]">v1.0</span>
          </div>
        </div>
      </div>
    </div>
  );
}