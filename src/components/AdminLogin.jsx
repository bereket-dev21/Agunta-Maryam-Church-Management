
import { useState } from 'react';
import {
  Church,
  LockKeyhole,
  User,
  Eye,
  EyeOff,
  ShieldCheck,
  ArrowRight,
  LoaderCircle,
} from 'lucide-react';
import './AdminLogin.css';

const API_URL = `${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api`;

export default function AdminLogin({ onLogin }) {
  const [username, setUsername] = useState('churchadmin');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!username.trim() || !password) {
      setError('Username and password are required.');
      return;
    }

    setLoading(true);

    try {
      const response = await fetch(`${API_URL}/admin/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          username: username.trim(),
          password,
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success || !data.token) {
        throw new Error(data.message || 'Login failed. Check your credentials.');
      }

      onLogin(data.token);
    } catch (err) {
      setError(
        err.message === 'Failed to fetch'
          ? 'Cannot connect to the server. Make sure your backend is running.'
          : err.message
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="admin-login-page">
      <div className="login-glow login-glow-one" />
      <div className="login-glow login-glow-two" />

      <section className="admin-login-card">
        <div className="login-church-icon">
          <Church size={34} />
        </div>

        <div className="login-heading">
          <span className="login-eyebrow">AGUNTA MARYAM CHURCH</span>
          <h1>Welcome Back</h1>
          <p>Sign in to access the church management system.</p>
        </div>

        <div className="login-security">
          <ShieldCheck size={17} />
          <span>Secure Administrator Access</span>
        </div>

        <form onSubmit={handleSubmit}>
          <label htmlFor="admin-username">Username</label>
          <div className="login-input-wrap">
            <User size={19} />
            <input
              id="admin-username"
              type="text"
              placeholder="Enter admin username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
              required
            />
          </div>

          <label htmlFor="admin-password">Password</label>
          <div className="login-input-wrap">
            <LockKeyhole size={19} />
            <input
              id="admin-password"
              type={showPassword ? 'text' : 'password'}
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
            />
            <button
              type="button"
              className="password-toggle"
              onClick={() => setShowPassword(!showPassword)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
            </button>
          </div>

          {error && (
            <div className="login-error" role="alert">
              {error}
            </div>
          )}

          <button
            type="submit"
            className="login-submit"
            disabled={loading}
          >
            {loading ? (
              <>
                <LoaderCircle className="login-spinner" size={19} />
                Signing in...
              </>
            ) : (
              <>
                Sign In
                <ArrowRight size={19} />
              </>
            )}
          </button>
        </form>

        <p className="login-footer">
          Agunta Maryam Church <span>•</span> Management System
        </p>
      </section>
    </main>
  );
}
