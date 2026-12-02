// Sidebar navigation, grouped by section, per role.
export const NAV_CONFIG = {
  fishpond_owner: [
    { section: null, items: [{ label: 'Dashboard', to: '/owner/dashboard', icon: 'dashboard' }] },
    {
      section: 'Fishpond Management',
      items: [
        { label: 'Fisherfolk Registration', to: '/owner/fisherfolk-registration', icon: 'approval' },
        { label: 'Fishpond List', to: '/owner/fishponds', icon: 'list' },
        { label: 'Inventory & Resources', to: '/owner/inventory', icon: 'clipboard' },
      ],
    },
    {
      section: 'Monitoring',
      items: [
        { label: 'Feeding Records', to: '/owner/monitoring/feeding', icon: 'clipboard' },
        { label: 'Survival Monitoring', to: '/owner/monitoring/survival', icon: 'survival' },
      ],
    },
    {
      section: 'Harvest',
      items: [{ label: 'Harvest Estimation', to: '/owner/harvest-estimation', icon: 'harvest' }],
    },
    {
      section: 'Sales & Marketplace',
      items: [
        { label: 'Sales Records', to: '/owner/monitoring/sales', icon: 'report' },
        { label: 'Expenses & Profit', to: '/owner/expenses', icon: 'sales' },
        { label: 'Product Management', to: '/owner/products', icon: 'store' },
        { label: 'Orders', to: '/owner/orders', icon: 'cart' },
      ],
    },
    { section: 'Reports', items: [{ label: 'Reports', to: '/owner/reports', icon: 'report' }] },
    {
      section: 'Settings',
      items: [{ label: 'Profile Settings', to: '/owner/settings/profile', icon: 'settings' }],
    },
  ],
  agriculture_staff: [
    { section: null, items: [{ label: 'Dashboard', to: '/agri/dashboard', icon: 'dashboard' }] },
    {
      section: 'Management',
      items: [
        { label: 'Fishponds', to: '/agri/fishponds', icon: 'list' },
        { label: 'Fishpond Owners', to: '/agri/owners', icon: 'users' },
        { label: 'Fisherfolk Registration', to: '/agri/fisherfolk', icon: 'approval' },
        { label: 'Registered List', to: '/agri/registered-list', icon: 'clipboard' },
      ],
    },
    {
      section: 'Monitoring',
      items: [
        { label: 'Production', to: '/agri/monitoring/production', icon: 'fish' },
        { label: 'Mortality Overview', to: '/agri/monitoring/mortality', icon: 'mortality' },
        { label: 'Growth Overview', to: '/agri/monitoring/growth', icon: 'growth' },
        { label: 'Harvest Overview', to: '/agri/monitoring/harvest', icon: 'harvest' },
      ],
    },
    { section: 'Reports', items: [{ label: 'Reports', to: '/agri/reports', icon: 'report' }] },
  ],
  // My Orders, Profile Settings and Logout are in the account menu (top right).
  buyer: [
    {
      section: 'Marketplace',
      items: [{ label: 'Shop Fish', to: '/buyer/marketplace', icon: 'store' }],
    },
  ],
  admin: [
    { section: null, items: [{ label: 'Dashboard', to: '/admin/dashboard', icon: 'dashboard' }] },
    {
      section: 'Administration',
      items: [
        { label: 'User & Role Management', to: '/admin/users', icon: 'users' },
        { label: 'Inspection', to: '/admin/inspections', icon: 'approval' },
        { label: 'Species Management', to: '/admin/species', icon: 'fish' },
        { label: 'System Settings', to: '/admin/settings', icon: 'settings' },
        { label: 'Activity Logs', to: '/admin/activity-logs', icon: 'clipboard' },
        { label: 'Data Export / Backup', to: '/admin/backup', icon: 'download' },
      ],
    },
    // The Agriculture Office pages, except their Fishponds list and dashboard
    // (the admin's dashboard has the "Fishponds to Follow Up" table instead).
    {
      section: 'Management',
      items: [
        { label: 'Fishpond Owners', to: '/admin/owners', icon: 'users' },
        { label: 'Fisherfolk Registration', to: '/admin/fisherfolk', icon: 'approval' },
        { label: 'Registered List', to: '/admin/registered-list', icon: 'clipboard' },
      ],
    },
    {
      section: 'Monitoring',
      items: [
        { label: 'Production', to: '/admin/monitoring/production', icon: 'fish' },
        { label: 'Mortality Overview', to: '/admin/monitoring/mortality', icon: 'mortality' },
        { label: 'Growth Overview', to: '/admin/monitoring/growth', icon: 'growth' },
        { label: 'Harvest Overview', to: '/admin/monitoring/harvest', icon: 'harvest' },
      ],
    },
    { section: 'Reports', items: [{ label: 'Reports', to: '/admin/reports', icon: 'report' }] },
  ],
};

// Account-menu pages (top right), per role.
export const ACCOUNT_MENU = {
  fishpond_owner: [{ label: 'Profile Settings', to: '/owner/settings/profile', icon: 'settings' }],
  buyer: [
    { label: 'My Orders', to: '/buyer/orders', icon: 'bag' },
    { label: 'Profile Settings', to: '/buyer/settings/profile', icon: 'settings' },
  ],
};

export const ROLE_HOME = {
  fishpond_owner: '/owner/dashboard',
  agriculture_staff: '/agri/dashboard',
  admin: '/admin/dashboard',
  buyer: '/buyer/marketplace',
};

export function getPageTitle(pathname, role) {
  const items = [...(NAV_CONFIG[role] || []).flatMap((s) => s.items), ...(ACCOUNT_MENU[role] || [])];
  for (const item of items) {
    if (pathname === item.to || pathname.startsWith(`${item.to}/`)) return item.label;
  }
  return 'AquaTrack';
}
