import { useEffect, useRef, useState } from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import { ROLE_LABEL } from '../../utils/format';
import { ACCOUNT_MENU } from '../../utils/navConfig';
import Icon from '../ui/Icon';
import NotificationBell from './NotificationBell';
import LanguageToggle from '../../i18n/LanguageToggle';
import { useT } from '../../i18n/useT';

export default function Topbar({ title, onMenuClick }) {
  const { user, logout } = useAuth();
  const { t } = useT();
  const [open, setOpen] = useState(false);
  const menuRef = useRef(null);
  const initials = user.name
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
  const links = ACCOUNT_MENU[user.role] || [];

  // Close on an outside click or Escape.
  useEffect(() => {
    if (!open) return undefined;
    const onClick = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const itemClass = ({ isActive }) =>
    `flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors ${
      isActive ? 'bg-brand-50 text-brand-700' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
    }`;

  return (
    <header className="flex h-14 shrink-0 items-center justify-between border-b border-slate-200 bg-white/90 px-4 shadow-sm backdrop-blur sm:px-6">
      <div className="flex items-center gap-3">
        <button onClick={onMenuClick} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 lg:hidden">
          <Icon name="menu" className="h-5 w-5" />
        </button>
        <h1 className="text-sm font-bold text-slate-700 sm:text-base">{t(title)}</h1>
      </div>
      <div className="flex items-center gap-3">
        <LanguageToggle />
        <NotificationBell />
        <div ref={menuRef} className="relative border-l border-slate-200 pl-3">
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-haspopup="menu"
            aria-expanded={open}
            className="flex items-center gap-2.5 rounded-xl px-1.5 py-1 transition-colors hover:bg-slate-50"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-brand-400 to-brand-600 text-xs font-bold text-white shadow-sm">
              {initials}
            </div>
            <div className="hidden text-left sm:block">
              <p className="text-sm font-medium leading-tight text-slate-700">{user.name}</p>
              <p className="text-[11px] leading-tight text-slate-400">{t(ROLE_LABEL[user.role])}</p>
            </div>
            <Icon name="chevronDown" className={`hidden h-4 w-4 text-slate-400 transition-transform sm:block ${open ? 'rotate-180' : ''}`} />
          </button>

          {open && (
            <div role="menu" className="absolute right-0 top-full z-50 mt-2 w-56 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg">
              <div className="border-b border-slate-100 px-2.5 pb-2 pt-1 sm:hidden">
                <p className="truncate text-sm font-medium text-slate-800">{user.name}</p>
                <p className="text-[11px] text-slate-400">{t(ROLE_LABEL[user.role])}</p>
              </div>
              {links.map((l) => (
                <NavLink key={l.to} to={l.to} role="menuitem" className={itemClass} onClick={() => setOpen(false)}>
                  <Icon name={l.icon} className="h-4.5 w-4.5 shrink-0" />
                  {t(l.label)}
                </NavLink>
              ))}
              {links.length > 0 && <div className="my-1 border-t border-slate-100" />}
              <button
                type="button"
                role="menuitem"
                onClick={logout}
                className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-rose-50 hover:text-rose-600"
              >
                <Icon name="logout" className="h-4.5 w-4.5" />
                {t('Logout')}
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
