import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, LogIn } from 'lucide-react';
import Logo from '../components/Logo';
import LanguageSwitcher from '../components/LanguageSwitcher';
import { Eyebrow } from '../components/UI';
import { StackedLines } from '../components/RevealText';
import { useI18n } from '../i18n/I18nContext';
import { useAuth } from '../context/AuthContext';
import { API_BASE } from '../lib/api';

export default function SignIn() {
  const { t } = useI18n();
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  const r = t.reservation;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch(`${API_BASE}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();

      if (!res.ok || !data.ok) {
        throw new Error(data.error || 'Login failed');
      }

      login(data.user, data.user.token);
      navigate('/admin');
    } catch (err) {
      setError(err.message || 'Invalid credentials');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-svh bg-sand p-2 sm:p-3">
      <div className="relative isolate min-h-[calc(100svh-1rem)] overflow-hidden rounded-[2rem] bg-ocean-deep text-foam">
        <div className="absolute inset-0 -z-10">
          <img
            src="/images/background/taghazout.webp"
            alt=""
            className="h-full w-full object-cover"
            loading="lazy"
            decoding="async"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-ocean-deep/85 via-ocean-deep/55 to-ocean-deep/90" />
        </div>

        <header className="relative flex items-center justify-between px-6 pt-6 sm:px-10 sm:pt-8">
          <Link
            to="/"
            className="flex items-center gap-2 rounded-full border border-foam/20 bg-foam/10 px-4 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-foam backdrop-blur transition-colors hover:bg-foam/20"
          >
            <ArrowLeft className="size-4 rtl:-scale-x-100" />
            {r.back}
          </Link>
          <div className="flex items-center gap-3">
            <LanguageSwitcher />
            <div className="hidden sm:block">
              <Logo />
            </div>
          </div>
        </header>

        <div className="mx-auto grid w-full max-w-6xl gap-10 px-6 pb-16 pt-12 sm:px-10 sm:pt-20 lg:grid-cols-[0.95fr_1.05fr] lg:items-center lg:gap-16">
          <div className="max-w-md">
            <Eyebrow tone="light">Admin</Eyebrow>
            <StackedLines
              as="h1"
              lines={['Crew', 'access']}
              className="mt-4 font-display text-5xl font-medium leading-[0.95] tracking-tight text-foam sm:text-7xl"
            />
            <p className="mt-6 text-sm leading-relaxed text-foam/70">
              Manage bookings, payments and guest reviews from one calm place. This area is for the Ziggiz crew.
            </p>
            <div className="mt-8 flex items-center gap-3 border-t border-foam/15 pt-5 text-[0.6rem] font-semibold uppercase tracking-[0.2em] text-foam/50">
              <span>30°25′N</span>
              <span className="size-1 rounded-full bg-sun" />
              <span>Taghazout · Morocco</span>
            </div>
          </div>

          <motion.form
            onSubmit={handleSubmit}
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: 'spring', stiffness: 200, damping: 26, delay: 0.15 }}
            className="flex flex-col gap-4 rounded-[1.5rem] border border-hairline bg-foam p-6 text-ink shadow-[0_30px_90px_-45px_rgba(11,59,58,0.8)] sm:p-8"
          >
            <div>
              <p className="font-display text-3xl font-medium tracking-tight text-ink">Welcome back</p>
              <p className="mt-1 text-sm text-ink-soft">Sign in to the reservation desk.</p>
            </div>

            <label className="block">
              <span className="text-xs font-semibold uppercase tracking-[0.18em] text-ink-soft">Email</span>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@ziggiz.com"
                required
                className="mt-2 w-full rounded-xl border border-hairline bg-sand-deep/45 px-4 py-3 text-sm text-ink outline-none transition-colors placeholder:text-ink-soft/60 focus:border-ocean focus:bg-foam [color-scheme:light]"
              />
            </label>

            <label className="block">
              <span className="text-xs font-semibold uppercase tracking-[0.18em] text-ink-soft">Password</span>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                required
                className="mt-2 w-full rounded-xl border border-hairline bg-sand-deep/45 px-4 py-3 text-sm text-ink outline-none transition-colors placeholder:text-ink-soft/60 focus:border-ocean focus:bg-foam [color-scheme:light]"
              />
            </label>

            {error && (
              <p role="alert" className="text-center text-sm text-coral">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="mt-2 flex items-center justify-center gap-2 rounded-full bg-ocean-deep px-7 py-3.5 text-sm font-semibold uppercase tracking-[0.12em] text-foam transition-colors hover:bg-ocean disabled:opacity-60"
            >
              <LogIn className="h-4 w-4" />
              {loading ? 'Signing in...' : 'Sign in'}
            </button>
          </motion.form>
        </div>
      </div>
    </div>
  );
}
