import React, { useEffect } from 'react';
import { Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import { useAppStore } from './context/AppContext';
import Layout from './components/Layout';

import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Students from './pages/Students';
import Teachers from './pages/Teachers';
import Cafeteria from './pages/Cafeteria';
import Reports from './pages/Reports';
import FeesPage from './pages/FeesPage';
import AdminUsers from './pages/AdminUsers';
import ParentDashboard from './pages/ParentDashboard';
import TeacherDashboard from './pages/TeacherDashboard';

function App() {
  const { state } = useAppStore();
  const navigate = useNavigate();

  // Redirect to login if not authenticated
  useEffect(() => {
    if (!state.currentUser && window.location.pathname !== '/login') {
      navigate('/login');
    }
    // Redirect parent/teacher to their portals if they try to access main dashboard
    if (state.currentUser?.role === 'parent' && window.location.pathname === '/') {
      navigate('/parent-portal');
    }
    if (state.currentUser?.role === 'teacher' && window.location.pathname === '/') {
      navigate('/teacher-portal');
    }
  }, [state.currentUser, navigate]);

  if (!state.currentUser) {
    return (
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }

  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/fees" element={<FeesPage />} />
        <Route path="/students" element={<Students />} />
        <Route path="/teachers" element={<Teachers />} />
        <Route path="/cafeteria" element={<Cafeteria />} />
        <Route path="/pos" element={<Cafeteria />} />
        <Route path="/inventory" element={<Cafeteria />} />
        <Route path="/reports" element={<Reports />} />
        <Route path="/parent-portal" element={<ParentDashboard />} />
        <Route path="/teacher-portal" element={<TeacherDashboard />} />
        <Route path="/users" element={<AdminUsers />} />
        <Route path="*" element={<div style={{ color: 'red', fontSize: '24px', padding: '20px' }}>ERROR 404: Ruta no encontrada</div>} />
      </Routes>
    </Layout>
  );
}

export default App;
