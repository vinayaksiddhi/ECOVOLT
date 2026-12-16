import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ToastProvider } from './components/ui';
import { AdminLayout } from './layouts/AdminLayout';
import { CitizenLayout } from './layouts/CitizenLayout';
import { PublicLayout } from './layouts/PublicLayout';
import { RecyclerLayout } from './layouts/RecyclerLayout';
import { PortalOverviewPage } from './pages/portal/PortalOverviewPage';
import { LandingPage } from './pages/public/LandingPage';
import { PublicPlaceholderPage } from './pages/public/PublicPlaceholderPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
    },
  },
});

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <BrowserRouter>
          <Routes>
            <Route element={<PublicLayout />}>
              <Route path="/" element={<LandingPage />} />
              <Route
                path="/about"
                element={
                  <PublicPlaceholderPage
                    title="About E-Cycle"
                    description="E-Cycle is a BMSIT&M CSE societal mini-project built to coordinate safe electronic waste disposal between citizens and authorised recyclers."
                    phaseLabel="Phase 3 Content"
                  />
                }
              />
              <Route
                path="/how-it-works"
                element={
                  <PublicPlaceholderPage
                    title="How E-Cycle Works"
                    description="Register your item, review item-specific and battery-specific safety prep, choose a verified partner for pickup or drop-off, and track verified handover updates."
                    phaseLabel="Phase 3 Content"
                  />
                }
              />
              <Route
                path="/disposal-guide"
                element={
                  <PublicPlaceholderPage
                    title="Category-Wise Disposal Guide"
                    description="Database-driven disposal instructions including a separate battery disposal pathway will be wired in Phase 2–3."
                    phaseLabel="Phase 3 Module"
                  />
                }
              />
              <Route
                path="/recyclers"
                element={
                  <PublicPlaceholderPage
                    title="Authorised Recycler Directory"
                    description="Searchable partner directory with OpenStreetMap locations, verification badges, and category filtering will be wired in Phase 3."
                    phaseLabel="Phase 3 Module"
                  />
                }
              />
              <Route
                path="/login"
                element={
                  <PublicPlaceholderPage
                    title="Sign In to E-Cycle"
                    description="Supabase Auth login and role-based portal redirection will be implemented in Phase 2."
                    phaseLabel="Phase 2 Module"
                  />
                }
              />
              <Route
                path="/register"
                element={
                  <PublicPlaceholderPage
                    title="Create Citizen Account"
                    description="Citizen registration backed by Supabase Auth and PostgreSQL will be implemented in Phase 2."
                    phaseLabel="Phase 2 Module"
                  />
                }
              />
            </Route>

            <Route path="/dashboard" element={<CitizenLayout />}>
              <Route
                index
                element={
                  <PortalOverviewPage
                    title="Citizen Dashboard"
                    subtitle="Manage your e-waste items, disposal requests, and handover tracking."
                    phaseTarget="Phase 3"
                  />
                }
              />
              <Route
                path="*"
                element={
                  <PortalOverviewPage
                    title="Citizen Portal Section"
                    subtitle="This Citizen Portal route is scaffolded and awaiting Phase 2–3 integration."
                    phaseTarget="Phase 3"
                  />
                }
              />
            </Route>

            <Route path="/recycler" element={<RecyclerLayout />}>
              <Route
                index
                element={
                  <PortalOverviewPage
                    title="Recycler Overview"
                    subtitle="Review incoming disposal requests, manage pickup schedules, and confirm handovers."
                    phaseTarget="Phase 4"
                  />
                }
              />
              <Route
                path="*"
                element={
                  <PortalOverviewPage
                    title="Recycler Portal Section"
                    subtitle="This Recycler Portal route is scaffolded and awaiting Phase 4 integration."
                    phaseTarget="Phase 4"
                  />
                }
              />
            </Route>

            <Route path="/admin" element={<AdminLayout />}>
              <Route
                index
                element={
                  <PortalOverviewPage
                    title="Admin Overview"
                    subtitle="Monitor platform users, verify partners, manage categories, and review PostgreSQL analytics."
                    phaseTarget="Phase 5"
                  />
                }
              />
              <Route
                path="*"
                element={
                  <PortalOverviewPage
                    title="Admin Portal Section"
                    subtitle="This Admin Portal route is scaffolded and awaiting Phase 5 integration."
                    phaseTarget="Phase 5"
                  />
                }
              />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </ToastProvider>
    </QueryClientProvider>
  );
}

export default App;
