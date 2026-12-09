import { Webhook } from 'lucide-react';
import { BrowserRouter, Link, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './auth';
import { ThemeToggle } from './components/ThemeToggle';
import { Button } from './components/ui/Button';
import { EndpointDetailPage } from './pages/EndpointDetailPage';
import { EndpointsPage } from './pages/EndpointsPage';
import { EventDetailPage } from './pages/EventDetailPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { ThemeProvider } from './theme';

function TopBar() {
  const { user, logout } = useAuth();
  return (
    <header className="border-b border-gray-200 dark:border-gray-800">
      <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3">
        <Link to="/" className="flex items-center gap-2 text-sm font-semibold text-gray-900 dark:text-gray-100">
          <Webhook size={18} className="text-indigo-600 dark:text-indigo-400" />
          Webhook Dashboard
        </Link>
        <div className="flex items-center gap-3">
          {user ? (
            <div className="flex items-center gap-3 text-sm">
              <span className="text-gray-600 dark:text-gray-400">{user.email}</span>
              <Button variant="ghost" onClick={logout} className="px-2 py-1">
                Log out
              </Button>
            </div>
          ) : (
            <div className="flex items-center gap-2 text-sm">
              <Link to="/login">
                <Button variant="ghost" className="px-2 py-1">
                  Log in
                </Button>
              </Link>
              <Link to="/register">
                <Button variant="secondary" className="px-3 py-1.5">
                  Sign up
                </Button>
              </Link>
            </div>
          )}
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}

function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <div className="min-h-screen">
            <TopBar />
            <Routes>
              <Route path="/" element={<EndpointsPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/endpoints/:id" element={<EndpointDetailPage />} />
              <Route path="/events/:id" element={<EventDetailPage />} />
            </Routes>
          </div>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
