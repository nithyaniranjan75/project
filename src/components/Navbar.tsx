import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import type { AppRoute, SessionUser } from '../types/healthcamp';
import { dashboardPathForRole } from '../lib/format';

interface NavbarProps {
  route: AppRoute;
  user: SessionUser | null;
  onNavigate: (path: string) => void;
  onLogout: () => void;
}

export function Navbar({ route, user, onNavigate, onLogout }: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const dashboardHref = user ? dashboardPathForRole(user.role) : '/login';

  const navItems: Array<{ label: string; path: string; active: boolean }> = [
    { label: 'Home', path: '/', active: route.page === 'home' },
    {
      label: 'Camps',
      path: '/camps',
      active: route.page === 'camps' || route.page === 'camp',
    },
    ...(user
      ? [
          {
            label: 'Dashboard',
            path: dashboardHref,
            active:
              route.page === 'patient-dashboard' ||
              route.page === 'organizer-dashboard' ||
              route.page === 'doctor-dashboard' ||
              route.page === 'admin-dashboard' ||
              route.page === 'token',
          },
        ]
      : [{ label: 'How It Works', path: '/#how-it-works', active: false }]),
  ];

  const handleClick = (path: string) => {
    setMobileOpen(false);
    if (path === '/#how-it-works') {
      onNavigate('/');
      setTimeout(() => {
        const el = document.getElementById('how-it-works');
        if (el) el.scrollIntoView({ behavior: 'smooth' });
      }, 60);
      return;
    }
    onNavigate(path);
  };

  return (
    <header className="no-print sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-[#DDE5E2]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line brand wordmark */}
        <button
          type="button"
          onClick={() => handleClick('/')}
          className="font-display text-lg font-bold tracking-tight text-[#10231F] whitespace-nowrap shrink-0 cursor-pointer"
        >
          HealthCamp Connect
        </button>

        {/* Zone 2: Concise single-line nav links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#52645F]">
          {navItems.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => handleClick(item.path)}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                item.active
                  ? 'border-[#0F766E] text-[#10231F]'
                  : 'border-transparent hover:text-[#10231F]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="hidden md:flex items-center shrink-0">
          {user ? (
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onLogout();
              }}
              className="px-4 py-2 text-sm font-medium text-[#10231F] bg-[#EDF2F0] hover:bg-[#DDE5E2] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sign Out
            </button>
          ) : (
            <button
              type="button"
              onClick={() => handleClick('/login')}
              className="px-4 py-2 text-sm font-medium text-white bg-[#0F766E] hover:bg-[#115E59] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sign In
            </button>
          )}
        </div>

        {/* Mobile menu toggle */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label="Toggle navigation menu"
          className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg text-[#10231F] hover:bg-[#EDF2F0] cursor-pointer"
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="md:hidden border-t border-[#DDE5E2] bg-white px-4 py-3 space-y-1">
          {navItems.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => handleClick(item.path)}
              className={`block w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium ${
                item.active
                  ? 'bg-[#E7F0EE] text-[#0F766E]'
                  : 'text-[#10231F] hover:bg-[#F7F9F8]'
              }`}
            >
              {item.label}
            </button>
          ))}
          <div className="pt-2 border-t border-[#EDF2F0]">
            {user ? (
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onLogout();
                }}
                className="w-full py-2.5 px-3 text-sm font-medium text-[#10231F] bg-[#EDF2F0] rounded-lg text-left"
              >
                Sign Out ({user.name})
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleClick('/login')}
                className="w-full py-2.5 px-3 text-sm font-medium text-white bg-[#0F766E] rounded-lg text-center"
              >
                Sign In
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
