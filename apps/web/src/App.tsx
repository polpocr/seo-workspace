import type { ReactNode } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { getToken } from './api';
import Layout from './components/Layout';
import { InviteAccept, Login } from './pages/Auth';
import { SiteNew, Sites } from './pages/Sites';
import Dashboard from './pages/Dashboard';
import Inventory, { PageDetail } from './pages/Inventory';
import Issues from './pages/Issues';
import Compare from './pages/Compare';
import Settings from './pages/Settings';
import Org from './pages/Org';

function Private({ children }: { children: ReactNode }) {
  if (!getToken()) return <Navigate to="/login" replace />;
  return children;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/invite/:token" element={<InviteAccept />} />
      <Route
        element={
          <Private>
            <Layout />
          </Private>
        }
      >
        <Route path="/sites" element={<Sites />} />
        <Route path="/sites/new" element={<SiteNew />} />
        <Route path="/sites/:siteId" element={<Dashboard />} />
        <Route path="/sites/:siteId/pages" element={<Inventory />} />
        <Route path="/sites/:siteId/pages/:pageId" element={<PageDetail />} />
        <Route path="/sites/:siteId/issues" element={<Issues />} />
        <Route path="/sites/:siteId/compare" element={<Compare />} />
        <Route path="/sites/:siteId/settings" element={<Settings />} />
        <Route path="/org" element={<Org />} />
      </Route>
      <Route path="*" element={<Navigate to="/sites" replace />} />
    </Routes>
  );
}
