import { BrowserRouter, Routes, Route, Navigate, useSearchParams } from 'react-router-dom';
import { AuthProvider, useAuth } from './auth/AuthContext';
import LanguageProvider from './i18n/LanguageProvider';
import ProtectedRoute from './auth/ProtectedRoute';
import DashboardLayout from './components/layout/DashboardLayout';
import { ROLE_HOME } from './utils/navConfig';

import LandingPage from './pages/LandingPage';
import LoginPage from './pages/auth/LoginPage';
import RegisterPage from './pages/auth/RegisterPage';
import VerifyEmailPage from './pages/auth/VerifyEmailPage';
import ChangePasswordRequired from './pages/auth/ChangePasswordRequired';
import NotFound from './pages/NotFound';
import VerifyPage from './pages/VerifyPage';
import PublicMarketplace from './pages/PublicMarketplace';

import OwnerDashboard from './pages/owner/OwnerDashboard';
import FishpondList from './pages/owner/FishpondList';
import RegisterFishpond from './pages/owner/RegisterFishpond';
import FishpondDetail from './pages/owner/FishpondDetail';
import FeedingRecords from './pages/owner/FeedingRecords';
import Expenses from './pages/owner/Expenses';
import SurvivalMonitoring from './pages/owner/SurvivalMonitoring';
import HarvestEstimation from './pages/owner/HarvestEstimation';
import SalesRecords from './pages/owner/SalesRecords';
import InventoryManagement from './pages/owner/InventoryManagement';
import OwnerReports from './pages/owner/Reports';
import ProfileSettings from './pages/owner/ProfileSettings';
import FisherfolkRegistration from './pages/owner/FisherfolkRegistration';
import ProductManagement from './pages/owner/ProductManagement';
import OwnerOrders from './pages/owner/OwnerOrders';

import Marketplace from './pages/buyer/Marketplace';
import MyOrders from './pages/buyer/MyOrders';

import AgriDashboard from './pages/agri/AgriDashboard';
import FishpondsApproval from './pages/agri/FishpondsApproval';
import FishpondOwners from './pages/agri/FishpondOwners';
import FisherfolkApplications from './pages/agri/FisherfolkApplications';
import RegisteredList from './pages/agri/RegisteredList';
import ProductionOverview from './pages/agri/ProductionOverview';
import MortalityOverview from './pages/agri/MortalityOverview';
import GrowthOverview from './pages/agri/GrowthOverview';
import HarvestOverview from './pages/agri/HarvestOverview';
import AgriReports from './pages/agri/AgriReports';

import AdminDashboard from './pages/admin/AdminDashboard';
import UserManagement from './pages/admin/UserManagement';
import SpeciesManagement from './pages/admin/SpeciesManagement';
import SystemSettingsPage from './pages/admin/SystemSettingsPage';
import ActivityLogs from './pages/admin/ActivityLogs';
import DataExport from './pages/admin/DataExport';
import Inspections from './pages/admin/Inspections';

function Home() {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (user) return <Navigate to={ROLE_HOME[user.role]} replace />;
  return <LandingPage />;
}

// Buyer sign-up moved to the marketplace; keep old /register?type=buyer links working.
function OwnerRegister() {
  const [params] = useSearchParams();
  if (params.get('type') === 'buyer') return <Navigate to="/marketplace/register" replace />;
  return <RegisterPage />;
}

export default function App() {
  return (
    <BrowserRouter>
      <LanguageProvider>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<OwnerRegister />} />
          <Route path="/marketplace" element={<PublicMarketplace />} />
          <Route path="/marketplace/register" element={<RegisterPage buyer />} />
          <Route path="/verify-email" element={<VerifyEmailPage />} />
          <Route path="/verify/:code" element={<VerifyPage />} />
          <Route element={<ProtectedRoute />}>
            <Route path="/change-password" element={<ChangePasswordRequired />} />
          </Route>
          <Route path="/" element={<Home />} />

          <Route element={<ProtectedRoute roles={['fishpond_owner']} />}>
            <Route path="/owner" element={<DashboardLayout />}>
              <Route path="dashboard" element={<OwnerDashboard />} />
              <Route path="fisherfolk-registration" element={<FisherfolkRegistration />} />
              <Route path="fishponds" element={<FishpondList />} />
              <Route path="fishponds/new" element={<RegisterFishpond />} />
              <Route path="fishponds/:id" element={<FishpondDetail />} />
              <Route path="inventory" element={<InventoryManagement />} />
              {/* Stocking records now live on each fishpond's page. */}
              <Route path="monitoring/stocking" element={<Navigate to="/owner/fishponds" replace />} />
              <Route path="monitoring/feeding" element={<FeedingRecords />} />
              <Route path="monitoring/water-quality" element={<Navigate to="/owner/dashboard" replace />} />
              <Route path="monitoring/mortality" element={<Navigate to="/owner/monitoring/survival?add=mortality" replace />} />
              <Route path="monitoring/growth" element={<Navigate to="/owner/monitoring/survival?add=growth" replace />} />
              <Route path="monitoring/survival" element={<SurvivalMonitoring />} />
              <Route path="monitoring/sales" element={<SalesRecords />} />
              <Route path="expenses" element={<Expenses />} />
              <Route path="harvest-estimation" element={<HarvestEstimation />} />
              <Route path="reports" element={<OwnerReports />} />
              <Route path="products" element={<ProductManagement />} />
              <Route path="orders" element={<OwnerOrders />} />
              <Route path="settings/profile" element={<ProfileSettings />} />
            </Route>
          </Route>

          <Route element={<ProtectedRoute roles={['buyer']} />}>
            <Route path="/buyer" element={<DashboardLayout />}>
              <Route index element={<Navigate to="/buyer/marketplace" replace />} />
              <Route path="marketplace" element={<Marketplace />} />
              <Route path="orders" element={<MyOrders />} />
              <Route path="settings/profile" element={<ProfileSettings />} />
            </Route>
          </Route>

          <Route element={<ProtectedRoute roles={['agriculture_staff']} />}>
            <Route path="/agri" element={<DashboardLayout />}>
              <Route path="dashboard" element={<AgriDashboard />} />
              <Route path="fishponds" element={<FishpondsApproval />} />
              <Route path="owners" element={<FishpondOwners />} />
              <Route path="fisherfolk" element={<FisherfolkApplications />} />
              <Route path="registered-list" element={<RegisteredList />} />
              <Route path="monitoring/production" element={<ProductionOverview />} />
              <Route path="monitoring/mortality" element={<MortalityOverview />} />
              <Route path="monitoring/growth" element={<GrowthOverview />} />
              <Route path="monitoring/harvest" element={<HarvestOverview />} />
              <Route path="reports" element={<AgriReports />} />
            </Route>
          </Route>

          <Route element={<ProtectedRoute roles={['admin']} />}>
            <Route path="/admin" element={<DashboardLayout />}>
              <Route path="dashboard" element={<AdminDashboard />} />
              <Route path="users" element={<UserManagement />} />
              <Route path="inspections" element={<Inspections />} />
              <Route path="species" element={<SpeciesManagement />} />
              <Route path="settings" element={<SystemSettingsPage />} />
              <Route path="activity-logs" element={<ActivityLogs />} />
              <Route path="backup" element={<DataExport />} />
              <Route path="owners" element={<FishpondOwners />} />
              <Route path="fisherfolk" element={<FisherfolkApplications />} />
              <Route path="registered-list" element={<RegisteredList />} />
              <Route path="monitoring/production" element={<ProductionOverview />} />
              <Route path="monitoring/mortality" element={<MortalityOverview />} />
              <Route path="monitoring/growth" element={<GrowthOverview />} />
              <Route path="monitoring/harvest" element={<HarvestOverview />} />
              <Route path="reports" element={<AgriReports />} />
            </Route>
          </Route>

          <Route path="*" element={<NotFound />} />
        </Routes>
      </AuthProvider>
      </LanguageProvider>
    </BrowserRouter>
  );
}
