import { BrowserRouter, Link, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './auth';
import { EndpointDetailPage } from './pages/EndpointDetailPage';
import { EndpointsPage } from './pages/EndpointsPage';
import { EventDetailPage } from './pages/EventDetailPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';

function TopBar() {
  const { user, logout } = useAuth();
  return (
    <div className="border-b border-gray-200 px-4 py-3">
      <div className="mx-auto flex max-w-3xl items-center justify-between">
        <Link to="/" className="text-sm font-medium text-gray-900">
          Webhook Dashboard
        </Link>
        {user ? (
          <div className="flex items-center gap-3 text-sm text-gray-700">
            <span>{user.email}</span>
            <button type="button" onClick={logout} className="text-gray-500 hover:underline">
              Log out
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-3 text-sm">
            <Link to="/login" className="text-gray-700 hover:underline">
              Log in
            </Link>
            <Link to="/register" className="text-gray-700 hover:underline">
              Sign up
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <TopBar />
        <Routes>
          <Route path="/" element={<EndpointsPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/endpoints/:id" element={<EndpointDetailPage />} />
          <Route path="/events/:id" element={<EventDetailPage />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
