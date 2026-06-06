import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../services/auth';
import { Home, CreditCard, Wallet, FileText, BarChart } from 'lucide-react';

export default function Navbar() {
  const { user, logout } = useAuth();
  const nav = useNavigate();

  const handleLogout = () => {
    logout();
    nav('/login');
  };

  const menuItems = [
    { name: 'Dashboard', icon: <Home size={28} />, path: '/' },
    { name: 'Transactions', icon: <CreditCard size={28} />, path: '/Transactions' },
    { name: 'Budgets', icon: <Wallet size={28} />, path: '/Categories' },
    { name: 'Taxes', icon: <FileText size={28} />, path: '/Taxes' }
    //{ name: 'Reports', icon: <BarChart size={28} />, path: '/Reports' }
  ];

  return (
    <aside className="w-45 h-screen bg-gray-900 text-white flex flex-col items-center py-6 shadow-xl">

      <nav className="flex flex-col gap-6 w-full px-4">
        {menuItems.map((item) => (
          <NavLink
            key={item.name}
            to={item.path}
            className={({ isActive }) =>
              `flex flex-col items-center p-3 rounded-xl transition-all duration-300 shadow-md ${
                isActive ? 'bg-green-400 text-black scale-105' : 'bg-gray-800 hover:bg-gray-700 hover:text-gray-900'
              }`
            }
            end={item.path === '/'}
          >
            {item.icon}
            <span className="mt-2 text-sm font-semibold">{item.name}</span>
          </NavLink>
        ))}
      </nav>

     
    </aside>
  );
}
