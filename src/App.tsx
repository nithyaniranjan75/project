import { useEffect, useState } from 'react';
import type { AppRoute, SessionUser } from './types/healthcamp';
import { ensureSeedHashes, getCurrentUser, logoutUser } from './lib/store';
import { dashboardPathForRole } from './lib/format';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { HomePage } from './components/HomePage';
import { CampsPage } from './components/CampsPage';
import { CampDetailPage } from './components/CampDetailPage';
import { TokenPage } from './components/TokenPage';
import { AuthPage } from './components/AuthPage';
import { PatientDashboard } from './components/PatientDashboard';
import { OrganizerDashboard } from './components/OrganizerDashboard';
import { DoctorDashboard } from './components/DoctorDashboard';
import { AdminDashboard } from './components/AdminDashboard';
import { Toast } from './components/Toast';
import type { ToastMessage } from './components/Toast';

function parseHashRoute(hash: string): AppRoute {
  const clean = hash.replace(/^#/, '') || '/';
  const [rawPath, queryStr] = clean.split('?');
  const path = rawPath.replace(/\/+$/, '') || '/';
  const params = new URLSearchParams(queryStr || '');
  const next = params.get('next') || undefined;

  if (path === '/' || path === '/home') return { page: 'home' };
  if (path === '/camps') return { page: 'camps' };
  if (path === '/login') return { page: 'login', next };
  if (path === '/register') return { page: 'register', next };
  if (path === '/patient/dashboard') return { page: 'patient-dashboard' };
  if (path === '/organizer/dashboard') return { page: 'organizer-dashboard' };
  if (path === '/doctor/dashboard') return { page: 'doctor-dashboard' };
  if (path === '/admin/dashboard') return { page: 'admin-dashboard' };

  const campMatch = path.match(/^\/camp\/(\d+)$/);
  if (campMatch) return { page: 'camp', campId: Number(campMatch[1]) };

  const tokenMatch = path.match(/^\/token\/(\d+)$/);
  if (tokenMatch) return { page: 'token', regId: Number(tokenMatch[1]) };

  return { page: 'home' };
}

export default function App() {
  const [route, setRoute] = useState<AppRoute>(() =>
    typeof window !== 'undefined' ? parseHashRoute(window.location.hash) : { page: 'home' }
  );
  const [user, setUser] = useState<SessionUser | null>(() => getCurrentUser());
  const [toast, setToast] = useState<ToastMessage | null>(null);

  useEffect(() => {
    void ensureSeedHashes();
  }, []);

  useEffect(() => {
    const onHashChange = () => {
      setRoute(parseHashRoute(window.location.hash));
      window.scrollTo({ top: 0, behavior: 'auto' });
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const showToast = (type: 'success' | 'error', text: string) => {
    setToast({ id: Date.now(), type, text });
  };

  const navigate = (path: string) => {
    const targetHash = `#${path.startsWith('/') ? path : `/${path}`}`;
    if (window.location.hash === targetHash) {
      setRoute(parseHashRoute(targetHash));
      window.scrollTo({ top: 0, behavior: 'auto' });
    } else {
      window.location.hash = targetHash;
    }
  };

  const handleAuthenticated = (signedInUser: SessionUser, redirectPath: string) => {
    setUser(signedInUser);
    showToast('success', `Signed in as ${signedInUser.name}.`);
    navigate(redirectPath);
  };

  const handleLogout = () => {
    logoutUser();
    setUser(null);
    showToast('success', 'You have been signed out.');
    navigate('/login');
  };

  const renderPage = () => {
    switch (route.page) {
      case 'home':
        return <HomePage onNavigate={navigate} />;
      case 'camps':
        return <CampsPage onNavigate={navigate} />;
      case 'camp':
        return (
          <CampDetailPage
            campId={route.campId}
            user={user}
            onNavigate={navigate}
            onToast={showToast}
          />
        );
      case 'token':
        return (
          <TokenPage
            regId={route.regId}
            user={user}
            onNavigate={navigate}
            onToast={showToast}
          />
        );
      case 'login':
      case 'register':
        if (user && !route.next) {
          const target = dashboardPathForRole(user.role);
          if (user.role === 'patient') {
            return <PatientDashboard user={user} onNavigate={navigate} onToast={showToast} />;
          }
          if (user.role === 'organizer') {
            return <OrganizerDashboard user={user} onNavigate={navigate} onToast={showToast} />;
          }
          if (user.role === 'doctor') {
            return <DoctorDashboard user={user} onToast={showToast} />;
          }
          if (user.role === 'admin') {
            return <AdminDashboard user={user} onToast={showToast} />;
          }
          return <HomePage onNavigate={() => navigate(target)} />;
        }
        return (
          <AuthPage
            key={route.page}
            initialMode={route.page}
            nextPath={route.next}
            onAuthenticated={handleAuthenticated}
            onNavigate={navigate}
          />
        );
      case 'patient-dashboard':
        if (!user) {
          return (
            <AuthPage
              initialMode="login"
              nextPath="/patient/dashboard"
              onAuthenticated={handleAuthenticated}
              onNavigate={navigate}
            />
          );
        }
        if (user.role !== 'patient') {
          return (
            <div className="max-w-lg mx-auto px-4 py-16 text-center">
              <h1 className="font-display text-2xl font-bold text-[#10231F] mb-2">
                Patient dashboard only
              </h1>
              <p className="text-sm text-[#52645F] mb-6">
                You are signed in as {user.role}. Open your role dashboard instead.
              </p>
              <button
                type="button"
                onClick={() => navigate(dashboardPathForRole(user.role))}
                className="px-4 py-2.5 text-sm font-medium text-white bg-[#0F766E] rounded-lg cursor-pointer"
              >
                Go to My Dashboard
              </button>
            </div>
          );
        }
        return <PatientDashboard user={user} onNavigate={navigate} onToast={showToast} />;
      case 'organizer-dashboard':
        if (!user) {
          return (
            <AuthPage
              initialMode="login"
              nextPath="/organizer/dashboard"
              onAuthenticated={handleAuthenticated}
              onNavigate={navigate}
            />
          );
        }
        if (user.role !== 'organizer') {
          return (
            <div className="max-w-lg mx-auto px-4 py-16 text-center">
              <h1 className="font-display text-2xl font-bold text-[#10231F] mb-2">
                Organizer dashboard only
              </h1>
              <p className="text-sm text-[#52645F] mb-6">
                You are signed in as {user.role}. Open your role dashboard instead.
              </p>
              <button
                type="button"
                onClick={() => navigate(dashboardPathForRole(user.role))}
                className="px-4 py-2.5 text-sm font-medium text-white bg-[#0F766E] rounded-lg cursor-pointer"
              >
                Go to My Dashboard
              </button>
            </div>
          );
        }
        return <OrganizerDashboard user={user} onNavigate={navigate} onToast={showToast} />;
      case 'doctor-dashboard':
        if (!user) {
          return (
            <AuthPage
              initialMode="login"
              nextPath="/doctor/dashboard"
              onAuthenticated={handleAuthenticated}
              onNavigate={navigate}
            />
          );
        }
        if (user.role !== 'doctor') {
          return (
            <div className="max-w-lg mx-auto px-4 py-16 text-center">
              <h1 className="font-display text-2xl font-bold text-[#10231F] mb-2">
                Doctor dashboard only
              </h1>
              <p className="text-sm text-[#52645F] mb-6">
                You are signed in as {user.role}. Open your role dashboard instead.
              </p>
              <button
                type="button"
                onClick={() => navigate(dashboardPathForRole(user.role))}
                className="px-4 py-2.5 text-sm font-medium text-white bg-[#0F766E] rounded-lg cursor-pointer"
              >
                Go to My Dashboard
              </button>
            </div>
          );
        }
        return <DoctorDashboard user={user} onToast={showToast} />;
      case 'admin-dashboard':
        if (!user) {
          return (
            <AuthPage
              initialMode="login"
              nextPath="/admin/dashboard"
              onAuthenticated={handleAuthenticated}
              onNavigate={navigate}
            />
          );
        }
        if (user.role !== 'admin') {
          return (
            <div className="max-w-lg mx-auto px-4 py-16 text-center">
              <h1 className="font-display text-2xl font-bold text-[#10231F] mb-2">
                Admin dashboard only
              </h1>
              <p className="text-sm text-[#52645F] mb-6">
                You are signed in as {user.role}. Open your role dashboard instead.
              </p>
              <button
                type="button"
                onClick={() => navigate(dashboardPathForRole(user.role))}
                className="px-4 py-2.5 text-sm font-medium text-white bg-[#0F766E] rounded-lg cursor-pointer"
              >
                Go to My Dashboard
              </button>
            </div>
          );
        }
        return <AdminDashboard user={user} onToast={showToast} />;
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F9F8] text-[#10231F]">
      <Navbar route={route} user={user} onNavigate={navigate} onLogout={handleLogout} />
      <main className="flex-1">{renderPage()}</main>
      <Footer onNavigate={navigate} />
      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
