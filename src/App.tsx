import './App.css';

import IndexPage from './pages/Index';
import { lazy, Suspense } from 'react';
const FormRoute = lazy(() => import('./pages/form-route'));
import NotFoundPage from './pages/not-found';
import { RequireLogin } from '@/auth/require-login';
import { Toaster } from '@/components/ui/toaster';

import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';

function App() {
  return (
    <Router>
      <Suspense fallback={<div role="status" className="p-6">Loading form…</div>}>
      <Routes>
        <Route path="/" element={<RequireLogin><IndexPage /></RequireLogin>} />
        <Route
          path="/:formKey/:patientId/:appointmentId"
          element={<FormRoute />}
        />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
      </Suspense>
      <Toaster />
    </Router>
  );
}

export default App;
