import React, { useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Sidebar from './components/Sidebar';
import Header from './components/Header';
import Login from './pages/Login';
import AdminDashboard from './pages/AdminDashboard';
import ProjectHeadDashboard from './pages/ProjectHeadDashboard';
import TeamMemberDashboard from './pages/TeamMemberDashboard';
import ClientManagement from './pages/ClientManagement';
import HRManagement from './pages/HRManagement';
import Projects from './pages/Projects';
import LeavesPermissions from './pages/LeavesPermissions';
import MyReports from './pages/MyReports';
import UIProvider from './components/UIProvider';

export default function App() {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('saas_user');
    return saved ? JSON.parse(saved) : null;
  });

  const handleLoginSuccess = (userData) => {
    setUser(userData);
    localStorage.setItem('saas_user', JSON.stringify(userData));
  };

  const handleLogout = () => {
    setUser(null);
    localStorage.removeItem('saas_user');
  };

  // Helper route wrapper for layouts
  const ProtectedLayout = ({ children, allowedRoles, title, noScroll = false }) => {
    const [sidebarOpen, setSidebarOpen] = useState(false);

    if (!user) {
      return <Navigate to="/login" replace />;
    }
    if (!allowedRoles.includes(user.role)) {
      // Redirect to correct workspace
      const redirectPath = user.role === 'admin' ? '/admin' : user.role === 'project_head' ? '/head' : '/member';
      return <Navigate to={redirectPath} replace />;
    }

    return (
      <div className="flex h-screen overflow-hidden text-slate-800 font-sans">
        <Sidebar user={user} onLogout={handleLogout} isOpen={sidebarOpen} setIsOpen={setSidebarOpen} />
        {sidebarOpen && (
          <div 
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-30 lg:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}
        <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
          <Header 
            user={user} 
            title={title} 
            onMenuClick={() => setSidebarOpen(true)} 
            onLogout={handleLogout}
            onUserUpdate={(updated) => {
              setUser(updated);
              localStorage.setItem('saas_user', JSON.stringify(updated));
            }}
          />
          <main 
            className={`p-3 sm:p-5 lg:p-6 flex-grow bg-slate-200/70 ${
              noScroll ? 'overflow-hidden flex flex-col' : 'overflow-y-auto'
            }`}
          >
            {children}
          </main>
        </div>
      </div>
    );
  };

  return (
    <UIProvider>
      <Router>
        <Routes>
          {/* Public Login Route */}
          <Route 
            path="/login" 
            element={user ? <Navigate to={user.role === 'admin' ? '/admin' : user.role === 'project_head' ? '/head' : '/member'} replace /> : <Login onLoginSuccess={handleLoginSuccess} />} 
          />

          {/* ADMIN WORKSPACE */}
          <Route 
            path="/admin" 
            element={
              <ProtectedLayout allowedRoles={['admin']} title="Executive Admin Dashboard" noScroll={true}>
                <AdminDashboard />
              </ProtectedLayout>
            } 
          />
          <Route 
            path="/admin/clients" 
            element={
              <ProtectedLayout allowedRoles={['admin']} title="Client Relationship Pipelines">
                <ClientManagement />
              </ProtectedLayout>
            } 
          />
          <Route 
            path="/admin/hr" 
            element={
              <ProtectedLayout allowedRoles={['admin']} title="Personnel & HR Management">
                <HRManagement user={user} />
              </ProtectedLayout>
            } 
          />
          <Route 
            path="/admin/projects" 
            element={
              <ProtectedLayout allowedRoles={['admin']} title="Corporate Projects Analytics">
                <Projects userRole="admin" currentUserId={user?.id} />
              </ProtectedLayout>
            } 
          />
          <Route 
            path="/admin/projects/:projectId" 
            element={
              <ProtectedLayout allowedRoles={['admin']} title="Corporate Projects Analytics">
                <Projects userRole="admin" currentUserId={user?.id} />
              </ProtectedLayout>
            } 
          />

          {/* PROJECT HEAD WORKSPACE */}
          <Route 
            path="/head" 
            element={
              <ProtectedLayout allowedRoles={['project_head']} title="Operational Project Head Dashboard" noScroll={true}>
                <ProjectHeadDashboard currentUserId={user?.id} />
              </ProtectedLayout>
            } 
          />
          <Route 
            path="/head/projects" 
            element={
              <ProtectedLayout allowedRoles={['project_head']} title="Workspace Boards & Allocations">
                <Projects userRole="project_head" currentUserId={user?.id} />
              </ProtectedLayout>
            } 
          />
          <Route 
            path="/head/projects/:projectId" 
            element={
              <ProtectedLayout allowedRoles={['project_head']} title="Workspace Boards & Allocations">
                <Projects userRole="project_head" currentUserId={user?.id} />
              </ProtectedLayout>
            } 
          />
          <Route 
            path="/head/leaves" 
            element={
              <ProtectedLayout allowedRoles={['project_head']} title="Leave Management Portal">
                <LeavesPermissions user={user} />
              </ProtectedLayout>
            } 
          />
          <Route 
            path="/head/reports" 
            element={
              <ProtectedLayout allowedRoles={['project_head']} title="My Daily Work Reports">
                <MyReports user={user} />
              </ProtectedLayout>
            } 
          />

          {/* TEAM MEMBER WORKSPACE */}
          <Route 
            path="/member" 
            element={
              <ProtectedLayout allowedRoles={['team_member']} title="Team Member Performance Workspace" noScroll={true}>
                <TeamMemberDashboard currentUserId={user?.id} />
              </ProtectedLayout>
            } 
          />
          <Route 
            path="/member/projects" 
            element={
              <ProtectedLayout allowedRoles={['team_member']} title="My Tasks & Activity Board">
                <Projects userRole="team_member" currentUserId={user?.id} />
              </ProtectedLayout>
            } 
          />
          <Route 
            path="/member/projects/:projectId" 
            element={
              <ProtectedLayout allowedRoles={['team_member']} title="My Tasks & Activity Board">
                <Projects userRole="team_member" currentUserId={user?.id} />
              </ProtectedLayout>
            } 
          />
          <Route 
            path="/member/leaves" 
            element={
              <ProtectedLayout allowedRoles={['team_member']} title="Leave Management Portal">
                <LeavesPermissions user={user} />
              </ProtectedLayout>
            } 
          />
          <Route 
            path="/member/reports" 
            element={
              <ProtectedLayout allowedRoles={['team_member']} title="My Daily Work Reports">
                <MyReports user={user} />
              </ProtectedLayout>
            } 
          />

          {/* Catch-all Redirect */}
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </Router>
    </UIProvider>
  );
}
