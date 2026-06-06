import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import './styles.css';
import './index.css';

import Login from './pages/Login';
import Signup from './pages/Signup';
import Dashboard from './pages/Dashboard';
import Categories from './pages/Categories';
import Transactions from './pages/Transactions';
import Taxes from './pages/Taxes';
import Reports from './pages/Reports';

import Navbar from './components/Navbar';
import TopBar from "./components/TopBar";
import { AuthProvider, useAuth } from './services/auth';

// PRIVATE ROUTE
function PrivateRoute({ children }) {
  const { token } = useAuth();
  return token ? children : <Navigate to="/login" replace />;
}

// HIDE NAVBAR ON LOGIN & SIGNUP
function LayoutWithOptionalNavbar({ children }) {
  const { token } = useAuth();
  const location = useLocation();

  const hideNavbar =
    location.pathname === "/login" || location.pathname === "/signup";

  if (hideNavbar || !token) {
    return <>{children}</>;
  }

  return (
    <div className="flex flex-col min-h-screen w-full">
      {/* TOP HORIZONTAL BAR */}
      <TopBar />

      {/* MAIN LAYOUT: Sidebar + Content */}
      <div className="flex flex-1">
        <Navbar />

        <main className="flex-1 min-w-0 p-6 ">
          {children}
        </main>
      </div>
    </div>
  );
}



function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <LayoutWithOptionalNavbar>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/signup" element={<Signup />} />

            <Route path="/" element={<PrivateRoute><Dashboard /></PrivateRoute>} />
            <Route path="/categories" element={<PrivateRoute><Categories /></PrivateRoute>} />
            <Route path="/transactions" element={<PrivateRoute><Transactions /></PrivateRoute>} />
            <Route path="/taxes" element={<PrivateRoute><Taxes /></PrivateRoute>} />
            <Route path="/reports" element={<PrivateRoute><Reports /></PrivateRoute>} />
          </Routes>
        </LayoutWithOptionalNavbar>
      </BrowserRouter>
    </AuthProvider>
  );
}

const root = createRoot(document.getElementById('root'));
root.render(<App />);
