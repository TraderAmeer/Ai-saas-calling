import React from 'react';
import { Outlet, Link, useLocation } from 'react-router-dom';
import {
  Bot,
  ArrowLeft,
  ShieldCheck,
  Globe2,
  Sparkles,
  CheckCircle2,
  Radio,
  Zap,
  PhoneCall,
  Star,
  Users,
} from 'lucide-react';

export const AuthLayout = () => {
  const location = useLocation();
  const isLoginPage = location.pathname.includes('/login');

  return (
    <div className="min-h-screen bg-[#0b0f19] text-slate-100 flex flex-col justify-between selection:bg-indigo-500 selection:text-white relative">
      {/* Subtle Background Grid */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#1e293b12_1px,transparent_1px),linear-gradient(to_bottom,#1e293b12_1px,transparent_1px)] bg-[size:3rem_3rem] pointer-events-none" />

      {/* Top Navbar Header */}
      <header className="sticky top-0 z-50 bg-[#0b0f19]/90 backdrop-blur-md border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
          {/* Brand Logo */}
          <Link to="/" className="flex items-center gap-3 group">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-600 to-indigo-500 flex items-center justify-center shadow-lg shadow-indigo-500/25 group-hover:scale-105 transition-transform">
              <Bot className="w-6 h-6 text-white" />
            </div>
            <div>
              <span className="text-xl font-bold tracking-tight text-white flex items-center gap-1.5">
                Ledgzo <span className="text-indigo-400 font-extrabold">AI</span>
              </span>
              <span className="text-[10px] tracking-wider text-slate-400 uppercase block font-semibold">
                Autonomous Calling Platform
              </span>
            </div>
          </Link>

          {/* Nav Links */}
          <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-slate-300">
            <Link to="/#features" className="hover:text-white transition-colors">
              Features
            </Link>
            <Link to="/#pricing" className="hover:text-white transition-colors">
              Pricing
            </Link>
            <Link to="/#faq" className="hover:text-white transition-colors">
              FAQ
            </Link>
            <Link
              to="/app/voice-playground"
              className="hover:text-indigo-300 transition-colors flex items-center gap-1.5 text-xs px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-300 font-semibold"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              Live Studio
            </Link>
          </nav>

          {/* Back to Home CTA */}
          <div className="flex items-center gap-3">
            <Link
              to="/"
              className="text-xs font-semibold text-slate-300 hover:text-white px-3.5 py-2 rounded-lg bg-slate-900 border border-slate-700 hover:bg-slate-800 transition-all flex items-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Home</span>
            </Link>
          </div>
        </div>
      </header>

      {/* Main Split Grid Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center z-10">
        {/* Left Column: Value Proposition & Live Telemetry Banner */}
        <div className="hidden lg:flex lg:col-span-6 flex-col justify-center space-y-8 pr-4">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-indigo-950/80 border border-indigo-500/30 text-indigo-300 text-xs font-semibold uppercase tracking-wider w-fit">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
            <span>Autonomous Voice Calling • Zero Human Staff</span>
          </div>

          <div>
            <h1 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight leading-tight">
              Transform Your Phone Support with{' '}
              <span className="text-indigo-400">Human-Grade AI Voice</span>
            </h1>
            <p className="mt-4 text-sm text-slate-300 leading-relaxed max-w-lg">
              Automate customer inquiries, payroll questions, appointment scheduling, and invoice status calls 24/7 with zero hold times.
            </p>
          </div>

          {/* Key Benefit Checkpoints */}
          <div className="space-y-3.5 text-xs sm:text-sm text-slate-300">
            <div className="flex items-start gap-3">
              <div className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
                <CheckCircle2 className="w-3.5 h-3.5" />
              </div>
              <span>
                <strong className="text-white">90% Cost Reduction:</strong> Replace expensive manual call center shifts with self-hosted AI.
              </span>
            </div>

            <div className="flex items-start gap-3">
              <div className="w-5 h-5 rounded-full bg-indigo-500/20 text-indigo-400 flex items-center justify-center shrink-0 mt-0.5">
                <CheckCircle2 className="w-3.5 h-3.5" />
              </div>
              <span>
                <strong className="text-white">Sub-300ms Voice Latency:</strong> Ultra-fast conversational streaming with continuous duplex voice.
              </span>
            </div>

            <div className="flex items-start gap-3">
              <div className="w-5 h-5 rounded-full bg-purple-500/20 text-purple-400 flex items-center justify-center shrink-0 mt-0.5">
                <CheckCircle2 className="w-3.5 h-3.5" />
              </div>
              <span>
                <strong className="text-white">Worldwide Telephony:</strong> Provision real E.164 phone numbers across 60+ countries.
              </span>
            </div>
          </div>

          {/* Social Proof / Review Box */}
          <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 shadow-lg relative">
            <div className="flex items-center gap-1 text-amber-400 mb-2">
              {[...Array(5)].map((_, i) => (
                <Star key={i} className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
              ))}
            </div>
            <p className="text-xs text-slate-300 italic leading-relaxed">
              "Ledgzo AI handles over 600 inbound customer calls daily for our financial services with instant payroll answers and zero operator delays."
            </p>
            <div className="mt-3 flex items-center gap-2.5 text-[11px] text-slate-400">
              <div className="w-6 h-6 rounded-full bg-indigo-600 flex items-center justify-center text-white font-bold text-[10px]">
                LA
              </div>
              <div>
                <strong className="text-white block">Enterprise Operations Director</strong>
                <span>Financial & Payroll Services</span>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Clean White Authentication Form Card */}
        <div className="lg:col-span-6 flex justify-center w-full">
          <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl p-8 sm:p-10 border border-slate-200">
            {/* Top Toggle Pills */}
            <div className="flex items-center p-1 bg-slate-100 rounded-xl mb-6 text-xs font-semibold">
              <Link
                to="/login"
                className={`flex-1 text-center py-2 rounded-lg transition-all ${
                  isLoginPage ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Sign In
              </Link>
              <Link
                to="/register"
                className={`flex-1 text-center py-2 rounded-lg transition-all ${
                  !isLoginPage ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Create Workspace
              </Link>
            </div>

            {/* Outlet Component: LoginForm or RegisterForm */}
            <Outlet />
          </div>
        </div>
      </main>

      {/* Footer Bar */}
      <footer className="border-t border-slate-800/80 bg-[#090d16] py-6 px-4 text-center text-xs text-slate-500 z-10 flex flex-col sm:flex-row items-center justify-between max-w-7xl mx-auto w-full gap-3">
        <div>© 2026 Ledgzo Books & Ledgzo AI Platform. All rights reserved.</div>
        <div className="flex items-center gap-2 text-[11px] text-slate-400">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
          <span>All Voice Inference Nodes 100% Operational</span>
        </div>
      </footer>
    </div>
  );
};

export default AuthLayout;
