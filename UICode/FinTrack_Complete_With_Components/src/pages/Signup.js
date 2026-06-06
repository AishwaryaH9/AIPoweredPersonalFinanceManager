import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../services/auth';

export default function Signup() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState(null); // Added for potential signup error handling
  const auth = useAuth();
  const nav = useNavigate();

  async function submit(e) {
    e.preventDefault();
    try {
      // Assuming auth.signup returns on success or throws an error
      await auth.signup({ name, email, phone, password });
      nav('/');
    } catch (error) {
      // Add basic error handling similar to Login component
      setErr(error.response?.data?.error || 'Signup failed');
    }
  }

  return (
    <div style={{ display: 'flex', minHeight: '100vh' }}>
      
      {/* LEFT SIDE IMAGE BLOCK (Mirroring Login) */}
      <div
        style={{
          flex: 1,
          background: '#0b3a1f', // Same background color
          padding: 80,
          color: '#fff',
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          position: 'relative',
        }}
      >
        {/* Main Image (Placeholder - Update the src if you have a different image) */}
        <img
          src="/assets/Signup.jpg" // Using the same image source as Login, consider changing to Login.jpg or similar
          alt="hero"
          style={{
            width: '70%',
            height: '70%',
            borderRadius: 12,
            objectFit: 'cover',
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
            userSelect: 'none',
          }}
        >
          FINTRACK
        </h1>
      </div>

      {/* RIGHT SIDE SIGNUP FORM (Mirroring Login) */}
      <div
        style={{
          flex: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#0f0c16', // Same background color
        }}
      >
        <div
          style={{
            width: 420,
            background: '#1a1625', // Same form background color
            padding: 36,
            borderRadius: 12,
          }}
        >
          <h2 style={{ marginBottom: 20 }}>Create an account</h2>
          <form onSubmit={submit}>
            <input
              className="input"
              placeholder="Full name"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <input
              className="input"
              placeholder="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <input
              className="input"
              placeholder="Phone"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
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
              Sign up
            </button>
          </form>

          {/* Login Link (Mirroring Login's Signup link) */}
          <div style={{ marginTop: 12, color: '#bdb7c9' }}>
            Already have an account?{' '}
            <Link to="/login" style={{ color: '#c8ff2e' }}>
              Log in
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}