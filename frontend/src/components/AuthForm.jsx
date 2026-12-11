import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertCircle, Eye, EyeOff, Loader2 } from 'lucide-react';
import { useAuth } from '../context/useAuth';
import { useSeo } from '../utils/seo';

const AuthForm = ({ mode }) => {
  const isRegister = mode === 'register';
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  useSeo({ title: isRegister ? 'Create account' : 'Log in', path: isRegister ? '/register' : '/login' });

  const validate = () => {
    const next = {};
    if (isRegister && !/^[a-zA-Z0-9_.-]{3,30}$/.test(username.trim())) {
      next.username = '3-30 characters: letters, numbers, dot, dash or underscore';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) next.email = 'Please enter a valid email address';
    if (isRegister && password.length < 8) next.password = 'Password must be at least 8 characters';
    if (!isRegister && !password) next.password = 'Password is required';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    setLoading(true);
    const ok = isRegister
      ? await register(username, email, password)
      : await login(email, password);
    setLoading(false);
    if (ok) {
      const next = params.get('next');
      navigate(next && next.startsWith('/') && !next.startsWith('//') ? next : '/dashboard');
    }
  };

  const field = (id, label, input, error) => (
    <div>
      <label htmlFor={id} className="label">{label}</label>
      {input}
      {error && (
        <p id={`${id}-error`} className="field-error flex items-center gap-1">
          <AlertCircle size={14} aria-hidden="true" />{error}
        </p>
      )}
    </div>
  );

  return (
    <div className="mx-auto flex max-w-md flex-col justify-center px-4 py-16 sm:px-6">
      <div className="card p-7 sm:p-9">
        <h1 className="text-center font-serif text-3xl font-bold">{isRegister ? 'Join MiniBlog' : 'Welcome back'}</h1>
        <p className="mt-2 text-center text-sm text-charcoal-500">
          {isRegister ? 'Create a free account to write and respond to stories.' : 'Log in to continue your journey.'}
        </p>
        <form onSubmit={submit} noValidate className="mt-8 space-y-5">
          {isRegister && field('username', 'Username', (
            <input id="username" autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)}
              placeholder="your-name" className="input" aria-invalid={Boolean(errors.username)}
              aria-describedby={errors.username ? 'username-error' : undefined} />
          ), errors.username)}
          {field('email', 'Email address', (
            <input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com" className="input" aria-invalid={Boolean(errors.email)}
              aria-describedby={errors.email ? 'email-error' : undefined} />
          ), errors.email)}
          {field('password', 'Password', (
            <div className="relative">
              <input id="password" type={showPassword ? 'text' : 'password'}
                autoComplete={isRegister ? 'new-password' : 'current-password'}
                value={password} onChange={(e) => setPassword(e.target.value)}
                placeholder={isRegister ? 'At least 8 characters' : 'Your password'}
                className="input !pr-12" aria-invalid={Boolean(errors.password)}
                aria-describedby={errors.password ? 'password-error' : undefined} />
              <button type="button" onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-full p-2.5 text-charcoal-500 hover:bg-bone-200">
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          ), errors.password)}
          <button type="submit" disabled={loading} className="btn-primary w-full justify-center !py-3.5 text-base disabled:cursor-not-allowed disabled:opacity-60">
            {loading
              ? <><Loader2 size={18} className="animate-spin" /> {isRegister ? 'Creating account…' : 'Signing in…'}</>
              : isRegister ? 'Create account' : 'Log in'}
          </button>
        </form>
        <p className="mt-6 text-center text-sm text-charcoal-500">
          {isRegister ? 'Already have an account? ' : "Don't have an account? "}
          <Link to={isRegister ? '/login' : '/register'} className="font-semibold text-gold-800 hover:underline">
            {isRegister ? 'Log in' : 'Sign up'}
          </Link>
        </p>
        {!isRegister && (
          <p className="mt-3 text-center text-xs leading-relaxed text-charcoal-500">
            Forgot your password? Password reset by email is not configured yet — contact the site owner to recover your account.
          </p>
        )}
      </div>
    </div>
  );
};

export default AuthForm;
