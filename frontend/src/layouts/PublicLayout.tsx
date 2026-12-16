import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { LogOut, Menu, Recycle, X } from 'lucide-react';
import { useAuth } from '../context/useAuth';
import { cn } from '../lib/cn';
import { getPortalPathForRole } from '../types/auth';

const publicLinks = [
  { to: '/', label: 'Home', end: true },
  { to: '/about', label: 'About E-Cycle' },
  { to: '/how-it-works', label: 'How It Works' },
  { to: '/disposal-guide', label: 'Disposal Guide' },
  { to: '/recyclers', label: 'Find Recyclers' },
];

export function PublicLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user, signOut } = useAuth();
  const navigate = useNavigate();

  const portalPath = user ? getPortalPathForRole(user.role) : '/login';

  const handleSignOut = async () => {
    await signOut();
    setMobileOpen(false);
    navigate('/login');
  };

  return (
    <div className="flex min-h-screen flex-col bg-surface-canvas text-charcoal-900">
      <header className="sticky top-0 z-40 border-b border-surface-border bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-forest-900 text-white">
              <Recycle className="h-5 w-5" />
            </span>
            <div className="leading-tight">
              <span className="block text-base font-bold tracking-tight text-forest-900">E-Cycle</span>
              <span className="block text-[11px] text-charcoal-500">Smart E-Waste Coordination</span>
            </div>
          </Link>

          <nav className="hidden items-center gap-1 md:flex" aria-label="Main navigation">
            {publicLinks.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    'rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-forest-50 text-forest-900'
                      : 'text-charcoal-700 hover:bg-surface-muted hover:text-charcoal-900',
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="hidden items-center gap-2.5 md:flex">
            {user ? (
              <>
                <Link
                  to={portalPath}
                  className="rounded-lg bg-forest-900 px-4 py-2 text-sm font-medium text-white hover:bg-forest-800"
                >
                  Open Portal
                </Link>
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-surface-border px-3 py-2 text-sm font-medium text-charcoal-700 hover:bg-surface-muted"
                >
                  <LogOut className="h-4 w-4" />
                  Sign out
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-lg px-3.5 py-2 text-sm font-medium text-charcoal-700 hover:bg-surface-muted"
                >
                  Log in
                </Link>
                <Link
                  to="/register"
                  className="rounded-lg bg-forest-900 px-4 py-2 text-sm font-medium text-white hover:bg-forest-800"
                >
                  Get Started
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            className="rounded-lg p-2 text-charcoal-700 hover:bg-surface-muted md:hidden"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {mobileOpen && (
          <div className="border-t border-surface-border bg-white px-4 py-3 md:hidden">
            <nav className="flex flex-col gap-1" aria-label="Mobile navigation">
              {publicLinks.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    cn(
                      'rounded-lg px-3 py-2 text-sm font-medium',
                      isActive ? 'bg-forest-50 text-forest-900' : 'text-charcoal-700 hover:bg-surface-muted',
                    )
                  }
                >
                  {item.label}
                </NavLink>
              ))}
              <div className="mt-2 flex gap-2 border-t border-surface-border pt-3">
                {user ? (
                  <>
                    <Link
                      to={portalPath}
                      onClick={() => setMobileOpen(false)}
                      className="flex-1 rounded-lg bg-forest-900 px-3 py-2 text-center text-sm font-medium text-white"
                    >
                      Open Portal
                    </Link>
                    <button
                      type="button"
                      onClick={() => void handleSignOut()}
                      className="flex-1 rounded-lg border border-surface-border px-3 py-2 text-center text-sm font-medium"
                    >
                      Sign out
                    </button>
                  </>
                ) : (
                  <>
                    <Link
                      to="/login"
                      onClick={() => setMobileOpen(false)}
                      className="flex-1 rounded-lg border border-surface-border px-3 py-2 text-center text-sm font-medium"
                    >
                      Log in
                    </Link>
                    <Link
                      to="/register"
                      onClick={() => setMobileOpen(false)}
                      className="flex-1 rounded-lg bg-forest-900 px-3 py-2 text-center text-sm font-medium text-white"
                    >
                      Get Started
                    </Link>
                  </>
                )}
              </div>
            </nav>
          </div>
        )}
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="border-t border-surface-border bg-white">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <p className="text-sm font-semibold text-forest-900">
                E-Cycle — BMSIT&amp;M CSE Societal Mini-Project
              </p>
              <p className="mt-1 max-w-2xl text-xs text-charcoal-500">
                E-Cycle is a coordination and information platform. It does not independently collect,
                transport, recycle, or certify e-waste. Actual waste handling is carried out by
                authorised collection and recycling partners.
              </p>
            </div>
            <div className="flex flex-wrap gap-4 text-xs text-charcoal-500">
              <Link to="/disposal-guide" className="hover:text-forest-900">
                Disposal Guide
              </Link>
              <Link to="/recyclers" className="hover:text-forest-900">
                Find Recyclers
              </Link>
              <Link to={portalPath} className="hover:text-forest-900">
                {user ? 'My Portal' : 'Sign In'}
              </Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
