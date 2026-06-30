import React from 'react';
import { Outlet } from 'react-router-dom';

const AuthLayout = () => (
  <div className="min-h-screen bg-app flex items-center justify-center p-4">
    <div className="w-full max-w-sm">
      <div className="bg-card rounded-card border border-border shadow-panel p-8">
        <Outlet />
      </div>
      <p className="text-center text-xs text-faint mt-6">FaceAttend · Roster HR</p>
    </div>
  </div>
);

export default AuthLayout;
