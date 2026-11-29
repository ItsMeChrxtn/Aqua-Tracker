import { useEffect, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import Icon from '../ui/Icon';
import Button from '../ui/Button';

// Section links point at the homepage so they also work from /marketplace.
const SECTION_LINKS = [
  { href: '/#features', label: 'Features' },
  { href: '/#how-it-works', label: 'How It Works' },
  { href: '/#who', label: "Who It's For" },
];

const marketplaceClass = ({ isActive }) =>
  `inline-flex items-center gap-1.5 transition-colors hover:text-brand-600 ${isActive ? 'text-brand-600' : ''}`;

// Public header shared by the landing page and the public marketplace.
// `buyerCta` swaps "Register Now" (fishpond owners) for buyer sign-up.
export default function SiteNavBar({ buyerCta = false }) {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const registerTo = buyerCta ? '/marketplace/register' : '/register';
  const registerLabel = buyerCta ? 'Register as Buyer' : 'Register Now';

  return (
    <header
      className={`sticky top-0 z-40 border-b bg-white/90 backdrop-blur transition-all duration-300 ${
        scrolled ? 'border-slate-300 shadow-md' : 'border-transparent shadow-none'
      }`}
    >
      <div className={`mx-auto flex max-w-6xl items-center justify-between px-5 transition-all duration-300 sm:px-8 ${scrolled ? 'py-2.5' : 'py-3.5'}`}>
        <Link to="/" className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-brand-400 to-brand-600 shadow-sm">
            <Icon name="freshwater" className="h-5 w-5 text-white" />
          </div>
          <span className="font-display text-[18px] font-semibold tracking-tight text-slate-900">AquaTrack</span>
        </Link>
        <nav className="hidden items-center gap-7 text-sm font-semibold text-slate-700 md:flex">
          {SECTION_LINKS.map((l) => (
            <a key={l.href} href={l.href} className="transition-colors hover:text-brand-600">{l.label}</a>
          ))}
          <NavLink to="/marketplace" className={marketplaceClass}>
            <Icon name="store" className="h-4 w-4" /> Marketplace
          </NavLink>
        </nav>
        <div className="hidden items-center gap-2.5 md:flex">
          <Link to="/login">
            <Button variant="secondary" size="sm">Sign In</Button>
          </Link>
          <Link to={registerTo}>
            <Button variant="accent" size="sm">{registerLabel}</Button>
          </Link>
        </div>
        <button onClick={() => setOpen((o) => !o)} className="rounded-lg p-2 text-slate-600 hover:bg-slate-50 md:hidden" aria-label="Menu">
          <Icon name={open ? 'close' : 'menu'} className="h-5 w-5" />
        </button>
      </div>
      {open && (
        <div className="border-t border-slate-300 bg-white px-5 py-4 md:hidden">
          <nav className="flex flex-col gap-3 text-sm font-semibold text-slate-700">
            {SECTION_LINKS.map((l) => (
              <a key={l.href} href={l.href} onClick={() => setOpen(false)}>{l.label}</a>
            ))}
            <NavLink to="/marketplace" className={marketplaceClass} onClick={() => setOpen(false)}>
              <Icon name="store" className="h-4 w-4" /> Marketplace
            </NavLink>
          </nav>
          <div className="mt-4 flex gap-2.5">
            <Link to="/login" className="flex-1"><Button variant="secondary" size="sm" className="w-full justify-center">Sign In</Button></Link>
            <Link to={registerTo} className="flex-1"><Button variant="accent" size="sm" className="w-full justify-center">Register</Button></Link>
          </div>
        </div>
      )}
    </header>
  );
}
