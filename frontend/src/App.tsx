import { lazy, Suspense, memo } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './hooks/useAuth';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { AppShellSkeleton, BoardSkeleton, DashboardSkeleton, HrContactsSkeleton, InterviewsSkeleton, MinimalSkeleton, ResumeSkeleton, Splash } from './components/PageSkeletons';
import UpdateBanner from './components/UpdateBanner';
import Tooltips from './components/Tooltips';
import { Skeleton } from './components/ui/skeleton';
import OfflinePage from './pages/OfflinePage';
const LandingPage = lazy(() => import('./pages/LandingPage'));
const LoginPage = lazy(() => import('./pages/LoginPage'));
const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const CalendarPage = lazy(() => import('./pages/CalendarPage'));
const InterviewsPage = lazy(() => import('./pages/InterviewsPage'));
const HrContactsPage = lazy(() => import('./pages/HrContactsPage'));
const PublicHrContactsPage = lazy(() => import('./pages/PublicHrContactsPage'));
const ResumeManagerPage = lazy(() => import('./pages/ResumeManagerPage'));
const TodayPage = lazy(() => import('./pages/TodayPage'));
const JobEditorPage = lazy(() => import('./pages/JobEditorPage'));
const RegisterPage = lazy(() => import('./pages/RegisterPage'));
const AuthCallback = lazy(() => import('./pages/AuthCallback'));
const Layout = lazy(() => import('./components/Layout'));
function AuthenticatedRedirect({ children }: {
    children: React.ReactNode;
}) {
    const { user, isLoading, isFetched } = useAuth();
    if (!isFetched && isLoading) {
        return (<div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <Skeleton className="h-10 w-48 rounded-lg"/>
          <p className="text-sm text-slate-500 dark:text-slate-400">Signing you in…</p>
        </div>
      </div>);
    }
    if (user) {
        return <Navigate to="/dashboard" replace/>;
    }
    return <>{children}</>;
}
function ProtectedRoute({ children }: {
    children: React.ReactNode;
}) {
    const { user, isLoading } = useAuth();
    if (isLoading) {
        return <AppShellSkeleton />;
    }
    if (!user) {
        return <Navigate to="/login" replace/>;
    }
    return <>{children}</>;
}
function App() {
    const isOnline = useOnlineStatus();
    if (!isOnline) {
        return <OfflinePage />;
    }
    return (<BrowserRouter>
      <Suspense fallback={<Splash />}>
        <Tooltips />
        <UpdateBanner />
        <Routes>
          <Route path="/" element={
                <Suspense fallback={<Splash />}>
                  <LandingPage />
                </Suspense>
              }/>
          <Route path="/login" element={<AuthenticatedRedirect>
                <Suspense fallback={<Splash />}>
                  <LoginPage />
                </Suspense>
              </AuthenticatedRedirect>}/>
          <Route path="/register" element={<AuthenticatedRedirect>
                <Suspense fallback={<Splash />}>
                  <RegisterPage />
                </Suspense>
              </AuthenticatedRedirect>}/>
          <Route path="/auth/callback" element={<Suspense fallback={<Splash />}>
                <AuthCallback />
              </Suspense>}/>
          <Route path="/share/hr-contacts/:token" element={<Suspense fallback={<div className="mx-auto max-w-6xl p-4"><HrContactsSkeleton /></div>}>
                <PublicHrContactsPage />
              </Suspense>}/>
          <Route path="/dashboard" element={<ProtectedRoute>
                <Suspense fallback={<AppShellSkeleton />}>
                  <Layout />
                </Suspense>
              </ProtectedRoute>}>
            <Route index element={<Suspense fallback={<DashboardSkeleton />}>
                  <TodayPage />
                </Suspense>}/>
            <Route path="board" element={<Suspense fallback={<BoardSkeleton />}>
                  <DashboardPage />
                </Suspense>}/>
            <Route path="calendar" element={<Navigate to="/dashboard/interviews?view=calendar" replace/>}/>
            <Route path="interviews" element={<Suspense fallback={<InterviewsSkeleton />}>
                  <InterviewsPage />
                </Suspense>}/>
            <Route path="hr-contacts" element={<Suspense fallback={<HrContactsSkeleton />}>
                  <HrContactsPage />
                </Suspense>}/>
            <Route path="jobs/new" element={<Suspense fallback={<MinimalSkeleton />}>
                  <JobEditorPage />
                </Suspense>}/>
            <Route path="jobs/:id/edit" element={<Suspense fallback={<MinimalSkeleton />}>
                  <JobEditorPage />
                </Suspense>}/>
            <Route path="insights" element={<Navigate to="/dashboard" replace/>}/>
            <Route path="resumes" element={<Suspense fallback={<ResumeSkeleton />}>
                  <ResumeManagerPage />
                </Suspense>}/>
          </Route>
          
          <Route path="*" element={<Navigate to="/" replace/>}/>
        </Routes>
      </Suspense>
    </BrowserRouter>);
}
export default App;
