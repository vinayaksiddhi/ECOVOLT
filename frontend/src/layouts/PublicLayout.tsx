import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { ArrowUpRight, LogOut, Menu, ShieldCheck, X } from 'lucide-react';
import { EcovoltMark } from '../components/brand/EcovoltMark';
import { useAuth } from '../context/useAuth';
import { cn } from '../lib/cn';
import { getPortalPathForRole } from '../types/auth';

const publicLinks = [
  { to: '/', label: 'Home', end: true },
  { to: '/about', label: 'About' },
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
      <header className="sticky top-0 z-40 border-b border-surface-border/80 bg-surface-canvas/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/" className="group focus:outline-none">
            <EcovoltMark />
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
                      ? 'bg-forest-950/5 text-forest-950 font-semibold'
                      : 'text-charcoal-700 hover:bg-surface-muted hover:text-forest-950',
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
                  className="inline-flex items-center gap-1.5 rounded-lg bg-forest-950 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-forest-800"
                >
                  Open Portal
                  <ArrowUpRight className="h-3.5 w-3.5 text-volt-400" />
                </Link>
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-surface-border bg-white px-3 py-2 text-sm font-medium text-charcoal-700 transition-colors hover:bg-surface-muted"
                >
                  <LogOut className="h-4 w-4" />
                  Sign out
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-lg px-3.5 py-2 text-sm font-medium text-charcoal-700 transition-colors hover:bg-surface-muted hover:text-forest-950"
                >
                  Log in
                </Link>
                <Link
                  to="/register"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-forest-950 px-4 py-2 text-sm font-medium text-white shadow-sm transition-colors hover:bg-forest-800"
                >
                  Schedule Pickup
                  <ArrowUpRight className="h-3.5 w-3.5 text-volt-400" />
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
          <div className="border-t border-surface-border bg-white px-4 py-4 shadow-elevated md:hidden">
            <nav className="flex flex-col gap-1" aria-label="Mobile navigation">
              {publicLinks.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    cn(
                      'rounded-lg px-3 py-2.5 text-sm font-medium',
                      isActive ? 'bg-forest-50 text-forest-950 font-semibold' : 'text-charcoal-700 hover:bg-surface-muted',
                    )
                  }
                >
                  {item.label}
                </NavLink>
              ))}
              <div className="mt-3 flex gap-2 border-t border-surface-border pt-3">
                {user ? (
                  <>
                    <Link
                      to={portalPath}
                      onClick={() => setMobileOpen(false)}
                      className="flex-1 rounded-lg bg-forest-950 px-3 py-2.5 text-center text-sm font-medium text-white"
                    >
                      Open Portal
                    </Link>
                    <button
                      type="button"
                      onClick={() => void handleSignOut()}
                      className="flex-1 rounded-lg border border-surface-border px-3 py-2.5 text-center text-sm font-medium"
                    >
                      Sign out
                    </button>
                  </>
                ) : (
                  <>
                    <Link
                      to="/login"
                      onClick={() => setMobileOpen(false)}
                      className="flex-1 rounded-lg border border-surface-border px-3 py-2.5 text-center text-sm font-medium"
                    >
                      Log in
                    </Link>
                    <Link
                      to="/register"
                      onClick={() => setMobileOpen(false)}
                      className="flex-1 rounded-lg bg-forest-950 px-3 py-2.5 text-center text-sm font-medium text-white"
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

      <footer className="border-t border-forest-800/40 bg-forest-950 text-forest-100">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="grid gap-10 md:grid-cols-12">
            <div className="md:col-span-6">
              <EcovoltMark variant="dark" />
              <p className="mt-4 max-w-md text-sm leading-relaxed text-forest-200/80">
                Precision electronic waste coordination linking households and organisations with
                authorised recovery partners, structured preparation protocols, and verified
                handover traceability.
              </p>
              <div className="mt-5 inline-flex items-start gap-2 rounded-lg border border-forest-800 bg-forest-900/60 px-3.5 py-2.5 text-xs leading-relaxed text-forest-200/90">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-volt-400" />
                <span>
                  ECOVOLT is a digital coordination and information platform. Physical collection,
                  transport, recycling, and regulatory certification are performed solely by
                  verified external partners.
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 md:col-span-6">
              <div>
                <h3 className="font-mono text-[11px] font-semibold uppercase tracking-widest text-volt-400">
                  Platform
                </h3>
                <ul className="mt-3 space-y-2.5 text-sm text-forest-200/85">
                  <li>
                    <Link to="/about" className="transition-colors hover:text-white">
                      About ECOVOLT
                    </Link>
                  </li>
                  <li>
                    <Link to="/how-it-works" className="transition-colors hover:text-white">
                      How It Works
                    </Link>
                  </li>
                  <li>
                    <Link to="/disposal-guide" className="transition-colors hover:text-white">
                      Disposal Guide
                    </Link>
                  </li>
                </ul>
              </div>

              <div>
                <h3 className="font-mono text-[11px] font-semibold uppercase tracking-widest text-volt-400">
                  Network
                </h3>
                <ul className="mt-3 space-y-2.5 text-sm text-forest-200/85">
                  <li>
                    <Link to="/recyclers" className="transition-colors hover:text-white">
                      Verified Recyclers
                    </Link>
                  </li>
                  <li>
                    <Link to="/disposal-guide" className="transition-colors hover:text-white">
                      Battery Pathway
                    </Link>
                  </li>
                </ul>
              </div>

              <div>
                <h3 className="font-mono text-[11px] font-semibold uppercase tracking-widest text-volt-400">
                  Access
                </h3>
                <ul className="mt-3 space-y-2.5 text-sm text-forest-200/85">
                  <li>
                    <Link to={portalPath} className="transition-colors hover:text-white">
                      {user ? 'Open Portal' : 'Sign In'}
                    </Link>
                  </li>
                  {!user && (
                    <li>
                      <Link to="/register" className="transition-colors hover:text-white">
                        Create Account
                      </Link>
                    </li>
                  )}
                </ul>
              </div>
            </div>
          </div>

          <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-forest-800/70 pt-6 text-xs text-forest-200/60 sm:flex-row sm:items-center">
            <p>© {new Date().getFullYear()} ECOVOLT Coordination Platform. All rights reserved.</p>
            <p className="font-mono text-[11px]">Transparent Handover Lifecycle • Battery Safety First</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
