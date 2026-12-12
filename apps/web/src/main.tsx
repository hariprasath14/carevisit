import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes } from 'react-router';
import { shouldRetry } from '@carevisit/shared';
import { Layout } from './components/Layout';
import './index.css';
import { onSessionChange, useSession } from './lib/session';
import { NotFoundPage } from './pages/pages';
import { ReportsPage } from './pages/ReportsPage';
import { ReviewPage } from './pages/ReviewPage';
import { SignInPage } from './pages/SignInPage';
import { TodayPage } from './pages/TodayPage';
import { VisitsPage } from './pages/VisitsPage';

const queryClient = new QueryClient({ defaultOptions: { queries: { retry: shouldRetry } } });
// Never show one person's data to the next person who signs in.
onSessionChange(() => {
  queryClient.clear();
});

function App() {
  const session = useSession();
  if (!session) return <SignInPage />;
  return (
    <Routes>
      <Route element={<Layout user={session.user} />}>
        <Route index element={<TodayPage timeZone={session.user.agency.timeZone} />} />
        <Route path="review" element={<ReviewPage timeZone={session.user.agency.timeZone} />} />
        <Route path="visits" element={<VisitsPage timeZone={session.user.agency.timeZone} />} />
        <Route path="reports" element={<ReportsPage timeZone={session.user.agency.timeZone} />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}

const root = document.getElementById('root');
if (!root) throw new Error('The page is missing its root element');

createRoot(root).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);
