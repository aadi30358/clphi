import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ThemeProvider } from './lib/theme';
import { ToastProvider } from './lib/toast';
import { AuthProvider, useAuth } from './lib/auth';
import LandingPage from './pages/LandingPage';
import { ForgotPasswordPage, LoginPage, RegisterPage } from './pages/AuthPages';
import DashboardLayout from './components/DashboardLayout';
import OverviewPage from './pages/dashboard/OverviewPage';
import CreateClipsPage from './pages/dashboard/CreateClipsPage';
import { ProjectDetailPage, ProjectsListPage } from './pages/dashboard/ProjectsPage';
import {
  BrandKitPage,
  CaptionsPage,
  MusicLibraryPage,
  ReactionsPage,
  ReframePage,
  SupercutsPage,
  TranscriptionPage,
  VideoEditorPage,
} from './pages/dashboard/StudiosPage';
import {
  BillingPage,
  HelpCenterPage,
  ScheduledPostsPage,
  SettingsPage,
  SocialAccountsPage,
} from './pages/dashboard/IntegrationsPage';
import AdminPage from './pages/AdminPage';

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen bg-surface text-ink flex items-center justify-center text-sm text-ink-muted">
        Loading workspace...
      </div>
    );
  }
  return user ? <>{children}</> : <Navigate to="/login" replace />;
}

function AdminRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  if (!user.is_admin) return <Navigate to="/dashboard" replace />;
  return <>{children}</>;
}

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />

              <Route
                path="/dashboard"
                element={
                  <ProtectedRoute>
                    <DashboardLayout />
                  </ProtectedRoute>
                }
              >
                <Route index element={<OverviewPage />} />
                <Route path="create" element={<CreateClipsPage />} />
                <Route path="projects" element={<ProjectsListPage />} />
                <Route path="projects/:projectId" element={<ProjectDetailPage />} />
                <Route path="editor" element={<VideoEditorPage />} />
                <Route path="transcription" element={<TranscriptionPage />} />
                <Route path="captions" element={<CaptionsPage />} />
                <Route path="reframe" element={<ReframePage />} />
                <Route path="reactions" element={<ReactionsPage />} />
                <Route path="supercuts" element={<SupercutsPage />} />
                <Route path="music" element={<MusicLibraryPage />} />
                <Route path="brand-kit" element={<BrandKitPage />} />
                <Route path="social" element={<SocialAccountsPage />} />
                <Route path="scheduled" element={<ScheduledPostsPage />} />
                <Route path="billing" element={<BillingPage />} />
                <Route path="settings" element={<SettingsPage />} />
                <Route path="help" element={<HelpCenterPage />} />
              </Route>

              <Route
                path="/admin"
                element={
                  <AdminRoute>
                    <AdminPage />
                  </AdminRoute>
                }
              />

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}
