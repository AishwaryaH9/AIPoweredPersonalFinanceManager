import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../services/auth';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState(null);
  const auth = useAuth();
  const nav = useNavigate();

  async function submit(e) {
    e.preventDefault();
    try {
      await auth.login(email, password);
      nav('/');
    } catch (error) {
      setErr(error.response?.data?.error || 'Login failed');
    }
  }

 return (
  <div style={{ display: 'flex', minHeight: '50vh' }}>

    {/* LEFT SIDE IMAGE BLOCK */}
    <div
      style={{
        flex: 1,
        background: '#0b3a1f',
        padding: 80,
        color: '#fff',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        position: 'relative'
      }}
    >
      {/* Main Image */}
      <img
        src="/assets/Signup.jpg"
        alt="hero"
        style={{
          width: '70%',
          height: '70%',
          borderRadius: 12,
          objectFit: 'cover'
        }}
      />

      {/* Overlay Text */}
      <h1
        style={{
          position: 'absolute',
          top: '30%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          color: '#c8ff2e',
          fontSize: '3rem',
          fontWeight: '800',
          textShadow: '0px 2px 10px rgba(0,0,0,0.7)',
          letterSpacing: 2,
          margin: 0,
          textAlign: 'center',
          userSelect: 'none'
        }}
      >
        FINTRACK
      </h1>
    </div>

    {/* RIGHT SIDE LOGIN FORM */}
    <div
      style={{
        flex: 1,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: '#0f0c16'
      }}
    >
      <div
        style={{
          width: 420,
          background: '#1a1625',
          padding: 36,
          borderRadius: 12,
        }}
      >
        <h2 style={{ marginBottom: 20 }}>Log in to your account</h2>
        <form onSubmit={submit}>
          <input
            className="input"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <input
            className="input"
            placeholder="Password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          {err && (
            <div style={{ color: '#ff6b6b', marginBottom: 8 }}>{err}</div>
          )}
          <button className="btn" style={{ width: '100%' }}>
            Log in
          </button>
        </form>

        <div style={{ marginTop: 12, color: '#bdb7c9' }}>
          Don't have an account?{" "}
          <Link to="/signup" style={{ color: '#c8ff2e' }}>
            Sign up
          </Link>
        </div>
      </div>
    </div>

  </div>
);
}