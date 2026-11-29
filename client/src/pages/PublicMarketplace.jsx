import { Link, Navigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import SiteNavBar from '../components/landing/SiteNavBar';
import Button from '../components/ui/Button';
import Marketplace from './buyer/Marketplace';

// Public marketplace (from "Marketplace" in the homepage menu and "Buy Fresh
// Fish"). Visitors can browse and open every product; placing an order asks
// them to register as a buyer first.
export default function PublicMarketplace() {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (user?.role === 'buyer') return <Navigate to="/buyer/marketplace" replace />;

  return (
    <div className="min-h-screen bg-slate-50 font-sans">
      <SiteNavBar buyerCta />
      <div className="bg-gradient-to-br from-brand-600 via-brand-800 to-slate-900">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-10 sm:px-8">
          <div>
            <span className="eyebrow text-brand-100">AquaTrack Marketplace</span>
            <h1 className="font-display mt-3 text-3xl font-semibold tracking-tight text-white sm:text-4xl">Fresh fish from Noveleta fishponds</h1>
            <p className="mt-2 max-w-xl text-sm text-brand-50">
              Browse what local fishpond owners are selling right now. Register as a buyer to place an order for pickup or delivery.
            </p>
          </div>
          {!user && (
            <div className="flex flex-wrap gap-2.5">
              <Link to="/marketplace/register">
                <Button variant="accent" icon="cart">Register as Buyer</Button>
              </Link>
              <Link to="/login">
                <Button variant="secondary" className="border-white/30 bg-white/10 text-white hover:bg-white/20">Sign In</Button>
              </Link>
            </div>
          )}
        </div>
      </div>
      <main className="mx-auto max-w-6xl px-5 py-8 sm:px-8">
        <Marketplace guest />
      </main>
    </div>
  );
}
