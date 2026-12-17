import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import { PublicOnlyRoute } from './components/auth/PublicOnlyRoute';
import { ToastProvider } from './components/ui';
import { AuthProvider } from './context/AuthContext';
import { AdminLayout } from './layouts/AdminLayout';
import { CitizenLayout } from './layouts/CitizenLayout';
import { PublicLayout } from './layouts/PublicLayout';
import { RecyclerLayout } from './layouts/RecyclerLayout';
import { PortalOverviewPage } from './pages/portal/PortalOverviewPage';
import { AdminAnalyticsPage } from './pages/admin/AdminAnalyticsPage';
import { AdminCategoriesPage } from './pages/admin/AdminCategoriesPage';
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import { AdminDisposalRecordsPage } from './pages/admin/AdminDisposalRecordsPage';
import { AdminRecyclersPage } from './pages/admin/AdminRecyclersPage';
import { AdminRequestDetailsPage } from './pages/admin/AdminRequestDetailsPage';
import { AdminRequestsPage } from './pages/admin/AdminRequestsPage';
import { AdminSystemSettingsPage } from './pages/admin/AdminSystemSettingsPage';
import { AdminUsersPage } from './pages/admin/AdminUsersPage';
import { AdminVerificationPage } from './pages/admin/AdminVerificationPage';
import { CitizenDashboardPage } from './pages/citizen/CitizenDashboardPage';
import { MyRequestsPage } from './pages/citizen/MyRequestsPage';
import { NotificationsPage } from './pages/citizen/NotificationsPage';
import { ProfilePage } from './pages/citizen/ProfilePage';
import { RaiseRequestPage } from './pages/citizen/RaiseRequestPage';
import { RequestDetailsPage } from './pages/citizen/RequestDetailsPage';
import { SettingsPage } from './pages/citizen/SettingsPage';
import { RecyclerRequestQueuePage } from './components/recycler/RecyclerRequestQueuePage';
import { RecyclerDashboardPage } from './pages/recycler/RecyclerDashboardPage';
import { RecyclerPartnerProfilePage } from './pages/recycler/RecyclerPartnerProfilePage';
import { RecyclerRequestDetailsPage } from './pages/recycler/RecyclerRequestDetailsPage';
import { RecyclerSchedulePage } from './pages/recycler/RecyclerSchedulePage';
import { ForgotPasswordPage } from './pages/auth/ForgotPasswordPage';
import { LoginPage } from './pages/auth/LoginPage';
import { RegisterPage } from './pages/auth/RegisterPage';
import { ResetPasswordPage } from './pages/auth/ResetPasswordPage';
import { AboutPage } from './pages/public/AboutPage';
import { DisposalGuidePage } from './pages/public/DisposalGuidePage';
import { HowItWorksPage } from './pages/public/HowItWorksPage';
import { LandingPage } from './pages/public/LandingPage';
import { RecyclersPage } from './pages/public/RecyclersPage';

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
      <AuthProvider>
        <ToastProvider>
          <BrowserRouter>
            <Routes>
              <Route element={<PublicLayout />}>
                <Route path="/" element={<LandingPage />} />
                <Route path="/about" element={<AboutPage />} />
                <Route path="/how-it-works" element={<HowItWorksPage />} />
                <Route path="/disposal-guide" element={<DisposalGuidePage portalMode="public" />} />
                <Route path="/recyclers" element={<RecyclersPage portalMode="public" />} />

                <Route element={<PublicOnlyRoute />}>
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="/register" element={<RegisterPage />} />
                  <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                </Route>
                <Route path="/reset-password" element={<ResetPasswordPage />} />
              </Route>

              <Route element={<ProtectedRoute allowedRoles={['CITIZEN']} />}>
                <Route path="/dashboard" element={<CitizenLayout />}>
                  <Route index element={<CitizenDashboardPage />} />
                  <Route path="raise-request" element={<RaiseRequestPage />} />
                  <Route path="requests" element={<MyRequestsPage />} />
                  <Route path="requests/:id" element={<RequestDetailsPage />} />
                  <Route path="recyclers" element={<RecyclersPage portalMode="citizen" />} />
                  <Route
                    path="disposal-guide"
                    element={<DisposalGuidePage portalMode="citizen" />}
                  />
                  <Route path="notifications" element={<NotificationsPage />} />
                  <Route path="profile" element={<ProfilePage />} />
                  <Route path="settings" element={<SettingsPage />} />
                  <Route
                    path="*"
                    element={
                      <PortalOverviewPage
                        title="Citizen Portal Section"
                        subtitle="This Citizen Portal route is protected and ready for Phase 3 integration."
                        phaseTarget="Phase 3"
                      />
                    }
                  />
                </Route>
              </Route>

              <Route element={<ProtectedRoute allowedRoles={['RECYCLER']} />}>
                <Route path="/recycler" element={<RecyclerLayout />}>
                  <Route index element={<RecyclerDashboardPage />} />
                  <Route
                    path="incoming"
                    element={<RecyclerRequestQueuePage key="incoming" mode="incoming" />}
                  />
                  <Route
                    path="accepted"
                    element={<RecyclerRequestQueuePage key="accepted" mode="accepted" />}
                  />
                  <Route path="schedule" element={<RecyclerSchedulePage />} />
                  <Route
                    path="collection"
                    element={<RecyclerRequestQueuePage key="collection" mode="collection" />}
                  />
                  <Route
                    path="processing"
                    element={<RecyclerRequestQueuePage key="processing" mode="processing" />}
                  />
                  <Route path="requests/:id" element={<RecyclerRequestDetailsPage />} />
                  <Route path="notifications" element={<NotificationsPage />} />
                  <Route path="profile" element={<RecyclerPartnerProfilePage />} />
                  <Route path="*" element={<Navigate to="/recycler" replace />} />
                </Route>
              </Route>

              <Route element={<ProtectedRoute allowedRoles={['ADMIN']} />}>
                <Route path="/admin" element={<AdminLayout />}>
                  <Route index element={<AdminDashboardPage />} />
                  <Route path="users" element={<AdminUsersPage />} />
                  <Route path="recyclers" element={<AdminRecyclersPage />} />
                  <Route path="verification" element={<AdminVerificationPage />} />
                  <Route path="categories" element={<AdminCategoriesPage />} />
                  <Route path="requests" element={<AdminRequestsPage />} />
                  <Route path="requests/:id" element={<AdminRequestDetailsPage />} />
                  <Route path="disposal-records" element={<AdminDisposalRecordsPage />} />
                  <Route path="analytics" element={<AdminAnalyticsPage />} />
                  <Route path="settings" element={<AdminSystemSettingsPage />} />
                  <Route path="notifications" element={<NotificationsPage />} />
                  <Route path="*" element={<Navigate to="/admin" replace />} />
                </Route>
              </Route>

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </ToastProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
