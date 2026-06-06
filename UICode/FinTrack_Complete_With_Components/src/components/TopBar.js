import React from "react";
import { useAuth } from "../services/auth";
import { useNavigate } from "react-router-dom";

export default function TopBar() {
  const { user, logout } = useAuth();
  const nav = useNavigate();

  const handleLogout = () => {
    logout();
    nav("/login");
  };

  return (
    <header
      className="
        w-full h-16 bg-gray-800 text-white 
        flex items-center justify-between
        px-6 shadow-md
      "
    >
      <div className="text-2xl font-bold">FinTrack</div>

      <div className="flex items-center gap-4">
        <span className="text-sm">👋 Hi, {user?.name || "User"}</span>

        <button
          onClick={handleLogout}
          className="
            px-4 py-1 bg-red-500 hover:bg-red-600 
            rounded-lg shadow-md text-sm
          "
        >
          Logout
        </button>
      </div>
    </header>
  );
}
