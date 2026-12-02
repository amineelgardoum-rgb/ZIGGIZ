import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { lazy, Suspense, useEffect } from 'react';
import Home from './pages/Home';
import SeoManager from './components/SeoManager';
import { useAuth } from './context/AuthContext';
import useLenis from './hooks/useLenis';
import { AnimatePresence, motion } from 'framer-motion';

const Reservation = lazy(() => import('./pages/Reservation'));
const AdminDashboard = lazy(() => import('./pages/AdminDashboard'));
const SignIn = lazy(() => import('./pages/SignIn'));

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

function ProtectedRoute({ children }) {
  const { isAdmin } = useAuth();
  return isAdmin ? children : <Navigate to="/signin" replace />;
}

export default function App() {
  const location = useLocation();
  useLenis();

  return (
    <>
      <ScrollToTop />
      <AnimatePresence mode="wait">
        <motion.div
          key={location.pathname}
          initial={{ opacity: 0, y: 28 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -28 }}
          transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
          className="min-h-screen"
        >
          <SeoManager />
          <Suspense fallback={null}><Routes>
            <Route path="/" element={<Home />} />
            <Route path="/reservation" element={<Reservation />} />
            <Route path="/signin" element={<SignIn />} />
            <Route
              path="/admin"
              element={
                <ProtectedRoute>
                  <AdminDashboard />
                </ProtectedRoute>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes></Suspense>
        </motion.div>
      </AnimatePresence>
    </>
  );
}
