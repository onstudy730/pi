import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import AuthLayout from '../layouts/AuthLayout';
import AppLayout from '../layouts/AppLayout';
import ProtectedRoute from '../components/ProtectedRoute';
import Login from '../pages/Login';
import Register from '../pages/Register';
import Overview from '../pages/Overview';
import LiveCheckIn from '../pages/LiveCheckIn';
import Employees from '../pages/Employees';
import AttendancePage from '../pages/AttendancePage';
import LeaveProofs from '../pages/LeaveProofs';
import ReportsPage from '../pages/ReportsPage';
import NotFound from '../pages/NotFound';

const AppRouter = () => (
  <Routes>
    <Route element={<AuthLayout />}>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
    </Route>

    <Route
      element={
        <ProtectedRoute>
          <AppLayout />
        </ProtectedRoute>
      }
    >
      <Route path="/overview"   element={<Overview />} />
      <Route path="/live"       element={<LiveCheckIn />} />
      <Route path="/employees"  element={<Employees />} />
      <Route path="/attendance" element={<AttendancePage />} />
      <Route path="/leave"      element={<LeaveProofs />} />
      <Route path="/reports"    element={<ReportsPage />} />
    </Route>

    <Route path="/"         element={<Navigate to="/overview" replace />} />
    <Route path="/dashboard" element={<Navigate to="/overview" replace />} />
    <Route path="/404"      element={<NotFound />} />
    <Route path="*"         element={<Navigate to="/404" replace />} />
  </Routes>
);

export default AppRouter;
