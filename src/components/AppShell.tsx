import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BarChart3,
  Bell,
  BellRing,
  Bike,
  Car,
  ChevronDown,
  Download,
  FileBadge,
  Fuel,
  Gauge,
  GitCommitHorizontal,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Receipt,
  Search,
  Settings,
  Shield,
  Smartphone,
  Sun,
  Truck,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { useActiveVehicle } from '../store/MotoTrackContext';
import { MotoTrackIcon } from './MotoTrackLogo';
import { ShadcnSelect } from './ui/select';
import { VEHICLE_THEMES } from '../themes';
import type { PageId } from '../types';
import { buildVehicleReminders } from '../utils/calculations';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface AppShellProps {
  activePage: PageId;
  onNavigate: (page: PageId) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onOpenQuickAdd: (type: 'expense' | 'fuel' | 'maintenance' | 'vehicle') => void;
  onOpenInstallGuide: () => void;
  children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({
  activePage,
  onNavigate,
  searchQuery,
  onSearchChange,
  onOpenQuickAdd,
  onOpenInstallGuide,
  children,
}) => {
  const {
    currentUser,
    activeVehicles,
    activeVehicle,
    vehicleMaintenanceLogs,
    vehicleCustomReminders,
    setActiveVehicleId,
    updateUserProfile,
    logout,
  } = useActiveVehicle();
  const [collapsed, setCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [vehicleMenuOpen, setVehicleMenuOpen] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isStandalone, setIsStandalone] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);
  const vehicleMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onPointerDown = (ev: MouseEvent) => {
      if (notifOpen && notifRef.current && !notifRef.current.contains(ev.target as Node)) {
        setNotifOpen(false);
      }
      if (
        vehicleMenuOpen &&
        vehicleMenuRef.current &&
        !vehicleMenuRef.current.contains(ev.target as Node)
      ) {
        setVehicleMenuOpen(false);
      }
    };
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        setNotifOpen(false);
        setVehicleMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [notifOpen, vehicleMenuOpen]);

  useEffect(() => {
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsStandalone(standalone);

    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const res = await deferredPrompt.userChoice;
      if (res.outcome === 'accepted') {
        setDeferredPrompt(null);
      }
    } else {
      onOpenInstallGuide();
    }
  };

  const reminders = buildVehicleReminders(
    activeVehicle,
    vehicleCustomReminders,
    vehicleMaintenanceLogs
  );
  const dueSoonCount = reminders.filter((r) => r.status === 'Due Soon' && !r.completed).length;
  const isEV = activeVehicle.fuelType === 'Electric';
  const activeTheme = VEHICLE_THEMES[activeVehicle.themeId];

  const VehicleIcon =
    activeVehicle.vehicleType === 'car' || activeVehicle.vehicleType === 'suv'
      ? Car
      : activeVehicle.vehicleType === 'commercial' || activeVehicle.vehicleType === 'truck'
        ? Truck
        : activeVehicle.vehicleType === 'ev'
          ? Zap
          : Bike;

  const navItems: { id: PageId; label: string; icon: React.ComponentType<{ className?: string }>; badge?: number }[] = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'my-bike', label: 'Vehicles', icon: VehicleIcon },
    { id: 'fuel', label: isEV ? 'Charging & Range' : 'Fuel & Mileage', icon: isEV ? Zap : Fuel },
    { id: 'maintenance', label: 'Maintenance', icon: Wrench },
    { id: 'expenses', label: 'Expenses', icon: Receipt },
    { id: 'accessories', label: 'Accessories', icon: Shield },
    { id: 'documents', label: 'Documents', icon: FileBadge },
    { id: 'odometer', label: 'Odometer', icon: Gauge },
    { id: 'timeline', label: 'Timeline', icon: GitCommitHorizontal },
    { id: 'analytics', label: 'Reports', icon: BarChart3 },
    { id: 'reminders', label: 'Reminders', icon: BellRing, badge: dueSoonCount || undefined },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  const handleNav = (id: PageId) => {
    onNavigate(id);
    setDrawerOpen(false);
    setNotifOpen(false);
    setVehicleMenuOpen(false);
  };

  return (
    <div className="h-[100dvh] flex bg-surface relative overflow-hidden">
      {/* Subtle ambient cockpit glow keyed to active vehicle theme */}
      <div
        aria-hidden="true"
        className="mt-ambient-glow pointer-events-none fixed -top-32 left-1/4 w-96 h-96 rounded-full blur-3xl transition-colors duration-500"
      />

      {/* Collapsible Desktop Sidebar */}
      <aside
        className={`hidden lg:flex flex-col justify-between h-full overflow-y-auto shrink-0 bg-surface-container-low/95 backdrop-blur-md border-r border-outline-variant/40 transition-all duration-200 z-30 ${
          collapsed ? 'w-16' : 'w-56'
        }`}
      >
        <div className={`flex flex-col gap-3 ${collapsed ? 'p-2' : 'p-3'}`}>
          <div
            className={`flex items-center ${
              collapsed ? 'flex-col gap-2.5 py-1' : 'justify-between gap-2 px-2 py-1'
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <MotoTrackIcon size={collapsed ? 34 : 36} className="shrink-0" />
              {!collapsed && (
                <div className="flex flex-col min-w-0">
                  <span className="font-headline text-title-md font-bold text-on-surface tracking-tight truncate">
                    Moto<span className="text-primary">Track</span>
                  </span>
                  <span className="text-label-sm text-outline truncate">{activeTheme.name}</span>
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              aria-label="Toggle sidebar"
              title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="w-8 h-8 rounded-lg bg-surface-container-high text-on-surface-variant hover:text-on-surface flex items-center justify-center transition-colors shrink-0"
            >
              {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
            </button>
          </div>

          <nav aria-label="Primary navigation" className="flex flex-col gap-0.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activePage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNav(item.id)}
                  title={collapsed ? item.label : undefined}
                  className={`flex items-center ${
                    collapsed ? 'justify-center px-0 py-2' : 'justify-between gap-2 px-2.5 py-1.5'
                  } rounded-lg text-left transition-colors ${
                    isActive
                      ? 'bg-primary-container/15 text-primary border border-primary-container/30'
                      : 'text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface border border-transparent'
                  }`}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Icon className="w-4 h-4 shrink-0" />
                    {!collapsed && <span className="font-label text-label-lg truncate">{item.label}</span>}
                  </span>
                  {!collapsed && item.badge ? (
                    <span className="px-2 py-0.5 rounded-full bg-warning/15 text-warning font-mono text-mono-sm">
                      {item.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Active Vehicle Switcher at Bottom of Sidebar */}
        <div
          ref={vehicleMenuRef}
          className={`${collapsed ? 'p-2' : 'p-2.5'} border-t border-outline-variant/40 relative flex flex-col gap-1.5`}
        >
          <button
            type="button"
            onClick={() => setVehicleMenuOpen((o) => !o)}
            title={collapsed ? `${activeVehicle.brand} ${activeVehicle.model}` : undefined}
            className={`w-full rounded-lg bg-surface-container ${
              collapsed ? 'p-1.5 justify-center' : 'p-2 justify-between gap-2'
            } flex items-center border border-outline-variant/30 hover:border-primary/40 transition-colors text-left`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-7 h-7 rounded-md bg-surface-container-high flex items-center justify-center text-primary shrink-0">
                <KeyRound className="w-3.5 h-3.5" />
              </div>
              {!collapsed && (
                <div className="flex flex-col min-w-0">
                  <span className="text-xs text-on-surface font-medium truncate leading-tight">
                    {activeVehicle.model}
                  </span>
                  <span className="font-mono text-[10px] text-outline truncate">
                    {activeVehicle.year} · {activeVehicle.fuelType}
                  </span>
                </div>
              )}
            </div>
            {!collapsed && <ChevronDown className="w-3.5 h-3.5 text-outline shrink-0" />}
          </button>
          {!collapsed && (
            <button
              type="button"
              onClick={() => logout()}
              className="w-full px-2 py-1.5 rounded-lg text-[11px] text-outline hover:text-error hover:bg-error-container/20 flex items-center gap-2 transition-colors"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Sign out ({currentUser.name})</span>
            </button>
          )}

          <AnimatePresence>
            {vehicleMenuOpen && (
              <motion.div
                initial={{ opacity: 0, y: 8, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 6, scale: 0.96 }}
                transition={{ duration: 0.16, ease: [0.2, 0, 0, 1] }}
                className={`absolute bottom-20 left-3 ${
                  collapsed ? 'w-60' : 'right-4'
                } rounded-xl bg-surface-container-high border border-outline-variant/60 shadow-2xl p-2 z-50 flex flex-col gap-1`}
              >
                <span className="px-2.5 py-1 text-label-sm text-outline uppercase tracking-wider">
                  Switch Garage Vehicle
                </span>
                {activeVehicles.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => {
                      setActiveVehicleId(v.id);
                      setVehicleMenuOpen(false);
                    }}
                    className={`px-2.5 py-2 rounded-lg text-left flex items-center justify-between text-body-sm transition-colors ${
                      v.id === activeVehicle.id
                        ? 'bg-primary-container/20 text-primary'
                        : 'text-on-surface hover:bg-surface-container-highest'
                    }`}
                  >
                    <span className="truncate font-medium">
                      {v.brand} {v.model}
                    </span>
                    <span className="font-mono text-mono-sm text-outline ml-2">{v.year}</span>
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    setVehicleMenuOpen(false);
                    onOpenQuickAdd('vehicle');
                  }}
                  className="mt-1 px-2.5 py-2 rounded-lg bg-primary-container text-white text-label-sm font-medium flex items-center justify-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Vehicle
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </aside>

      {/* Main Content Column */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0 h-full overflow-hidden">
        {/* Top Utility Header */}
        <header className="shrink-0 z-20 bg-surface/85 backdrop-blur-md border-b border-outline-variant/40 px-3 sm:px-5 lg:px-6 py-2 sm:py-2.5 pt-safe">
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-2">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                aria-label="Open navigation menu"
                className="lg:hidden w-9 h-9 rounded-lg bg-surface-container-high text-on-surface flex items-center justify-center border border-outline-variant/50 shrink-0"
              >
                <Menu className="w-4 h-4" />
              </button>
              <div className="flex flex-col min-w-0">
                <span className="text-label-sm text-on-surface-variant hidden sm:inline truncate">
                  Every Vehicle. Every Expense. One Place.
                </span>
                <span className="font-headline text-title-md font-semibold text-on-surface lg:hidden truncate">
                  {activeVehicle.model}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2.5 flex-1 justify-end max-w-xl">
              <label className="relative flex items-center flex-1 max-w-[150px] sm:max-w-xs">
                <span className="sr-only">Search MotoTrack</span>
                <Search className="w-3.5 h-3.5 text-outline absolute left-2.5 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder="Search..."
                  className="w-full rounded-lg bg-surface-container-lowest border border-input pl-8 pr-2.5 py-1.5 text-xs text-on-surface placeholder:text-outline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
                />
              </label>

              <button
                type="button"
                onClick={() =>
                  updateUserProfile({
                    colorMode: currentUser.colorMode === 'dark' ? 'light' : 'dark',
                  })
                }
                aria-label="Toggle dark or light theme"
                className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-surface-container-high text-on-surface-variant border border-border hover:text-on-surface flex items-center justify-center transition-colors shrink-0"
              >
                {currentUser.colorMode === 'dark' ? (
                  <Sun className="w-4 h-4" />
                ) : (
                  <Moon className="w-4 h-4" />
                )}
              </button>

              {!isStandalone && (
                <button
                  type="button"
                  onClick={handleInstallClick}
                  title="Install as Mobile App"
                  className="w-8 h-8 sm:w-auto sm:h-9 sm:px-3 inline-flex items-center justify-center gap-1.5 rounded-lg bg-primary-container/15 text-primary border border-primary-container/40 hover:bg-primary-container/25 transition-colors text-label-sm font-medium shrink-0"
                >
                  <Smartphone className="w-4 h-4" />
                  <span className="hidden sm:inline">Install App</span>
                </button>
              )}

              {/* Notification Center */}
              <div ref={notifRef} className="relative">
                <button
                  type="button"
                  onClick={() => setNotifOpen((o) => !o)}
                  aria-label="Notifications"
                  className="relative w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-surface-container-high text-on-surface-variant border border-outline-variant/50 hover:text-on-surface flex items-center justify-center transition-colors"
                >
                  <Bell className="w-4 h-4" />
                  {dueSoonCount > 0 && (
                    <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-primary-container text-white font-mono text-[10px] font-semibold flex items-center justify-center">
                      {dueSoonCount}
                    </span>
                  )}
                </button>

                <AnimatePresence>
                  {notifOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 8, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 6, scale: 0.96 }}
                      transition={{ duration: 0.16, ease: [0.2, 0, 0, 1] }}
                      className="absolute right-0 mt-2 w-[min(20rem,calc(100vw-1.5rem))] rounded-2xl bg-surface-container-high border border-outline-variant/60 shadow-2xl p-4 z-40"
                    >
                      <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-outline-variant/40">
                        <span className="text-title-md font-semibold text-on-surface">Cockpit Alerts</span>
                        <span className="text-label-sm text-primary">{reminders.length} Tracked</span>
                      </div>
                      <div className="flex flex-col gap-2.5 max-h-72 overflow-y-auto">
                        {reminders.slice(0, 4).map((r) => {
                          const isOver = /overdue|expired/i.test(r.detail);
                          return (
                            <button
                              key={r.id}
                              type="button"
                              onClick={() => handleNav('reminders')}
                              className="p-2.5 rounded-xl bg-surface-container border border-outline-variant/40 hover:border-primary/40 flex items-start gap-2.5 text-left transition-colors"
                            >
                              <Wrench
                                className={`w-4 h-4 shrink-0 mt-0.5 ${
                                  isOver
                                    ? 'text-error'
                                    : r.status === 'Due Soon'
                                      ? 'text-warning'
                                      : 'text-secondary'
                                }`}
                              />
                              <div className="flex flex-col gap-0.5 min-w-0">
                                <span className="text-label-sm text-on-surface font-medium truncate">{r.title}</span>
                                <span className="text-body-sm text-on-surface-variant">{r.detail}</span>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 min-h-0 overflow-hidden px-3 sm:px-4 pt-2.5 sm:pt-3 pb-[calc(3.75rem+env(safe-area-inset-bottom))] lg:pb-3 w-full flex flex-col">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation (< lg) — center Quick Add avoids overlapping pagination/cards */}
      <nav
        aria-label="Mobile quick navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-surface-container-low/95 backdrop-blur-md border-t border-outline-variant/50 px-1 pt-1.5 pb-safe grid grid-cols-6 items-center"
      >
        <button
          type="button"
          onClick={() => handleNav('dashboard')}
          className={`flex flex-col items-center gap-0.5 px-1 py-1 min-w-0 ${
            activePage === 'dashboard' ? 'text-primary' : 'text-on-surface-variant'
          }`}
        >
          <LayoutDashboard className="w-4 h-4" />
          <span className="text-[10px] leading-tight truncate">Home</span>
        </button>
        <button
          type="button"
          onClick={() => handleNav('fuel')}
          className={`flex flex-col items-center gap-0.5 px-1 py-1 min-w-0 ${
            activePage === 'fuel' ? 'text-primary' : 'text-on-surface-variant'
          }`}
        >
          {isEV ? <Zap className="w-4 h-4" /> : <Fuel className="w-4 h-4" />}
          <span className="text-[10px] leading-tight truncate">{isEV ? 'Charge' : 'Fuel'}</span>
        </button>
        <button
          type="button"
          onClick={() => handleNav('expenses')}
          className={`flex flex-col items-center gap-0.5 px-1 py-1 min-w-0 ${
            activePage === 'expenses' ? 'text-primary' : 'text-on-surface-variant'
          }`}
        >
          <Receipt className="w-4 h-4" />
          <span className="text-[10px] leading-tight truncate">Spend</span>
        </button>
        <div className="flex justify-center">
          <button
            type="button"
            onClick={() => onOpenQuickAdd('expense')}
            aria-label="Quick add record"
            className="w-10 h-10 -mt-3 rounded-full bg-primary-container text-white shadow-lg ring-4 ring-surface-container-low flex items-center justify-center hover:brightness-110 active:scale-95 transition-transform"
          >
            <Plus className="w-5 h-5" />
          </button>
        </div>
        <button
          type="button"
          onClick={() => handleNav('maintenance')}
          className={`flex flex-col items-center gap-0.5 px-1 py-1 min-w-0 ${
            activePage === 'maintenance' ? 'text-primary' : 'text-on-surface-variant'
          }`}
        >
          <Wrench className="w-4 h-4" />
          <span className="text-[10px] leading-tight truncate">Service</span>
        </button>
        <button
          type="button"
          onClick={() => handleNav('documents')}
          className={`flex flex-col items-center gap-0.5 px-1 py-1 min-w-0 ${
            activePage === 'documents' ? 'text-primary' : 'text-on-surface-variant'
          }`}
        >
          <FileBadge className="w-4 h-4" />
          <span className="text-[10px] leading-tight truncate">Docs</span>
        </button>
      </nav>

      {/* Mobile Drawer Overlay */}
      <AnimatePresence>
        {drawerOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 bg-scrim/75 backdrop-blur-xs"
              onClick={() => setDrawerOpen(false)}
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 320 }}
              className="relative w-72 max-w-[85vw] h-full bg-surface-container-low text-on-surface border-r border-outline-variant/50 flex flex-col justify-between z-10 overflow-y-auto"
            >
            <div>
              <header className="flex items-center justify-between p-5 border-b border-outline-variant/40">
                <div className="flex items-center gap-2.5">
                  <MotoTrackIcon size={32} />
                  <div>
                    <h2 className="font-headline text-title-md font-semibold text-on-surface">
                      Moto<span className="text-primary">Track</span>
                    </h2>
                    <p className="text-label-sm text-outline">{activeTheme.name}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Close navigation"
                  className="w-8 h-8 rounded-lg bg-surface-container-high text-on-surface-variant flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </header>

              {/* Mobile Garage Switcher */}
              <div className="p-4 border-b border-outline-variant/30 flex flex-col gap-2">
                <span className="text-label-sm text-outline uppercase tracking-wider">Active Vehicle</span>
                <ShadcnSelect
                  value={activeVehicle.id}
                  onValueChange={(v) => setActiveVehicleId(v)}
                  options={activeVehicles.map((v) => ({
                    value: v.id,
                    label: `${v.brand} ${v.model} (${v.year})`,
                  }))}
                />
                <button
                  type="button"
                  onClick={() => {
                    setDrawerOpen(false);
                    onOpenQuickAdd('vehicle');
                  }}
                  className="w-full py-2 rounded-xl bg-surface-container-high text-primary text-label-sm font-medium flex items-center justify-center gap-1.5 border border-outline-variant/40"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Another Vehicle
                </button>
              </div>

              <nav className="p-4 flex flex-col gap-1">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = activePage === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleNav(item.id)}
                      className={`px-3 py-2.5 rounded-xl flex items-center justify-between text-label-lg ${
                        isActive
                          ? 'bg-primary-container/15 text-primary'
                          : 'text-on-surface-variant hover:bg-surface-container-high'
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        <Icon className="w-4 h-4" />
                        {item.label}
                      </span>
                      {item.badge ? (
                        <span className="px-2 py-0.5 rounded-full bg-warning/15 text-warning font-mono text-mono-sm">
                          {item.badge}
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </nav>
            </div>

            <div className="p-4 border-t border-outline-variant/40 flex flex-col gap-2">
              {!isStandalone && (
                <button
                  type="button"
                  onClick={() => {
                    setDrawerOpen(false);
                    handleInstallClick();
                  }}
                  className="w-full py-2.5 px-4 rounded-xl bg-primary-container text-on-primary font-label text-label-lg font-medium flex items-center justify-center gap-2"
                >
                  <Download className="w-4 h-4" />
                  Install Mobile App
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  logout();
                }}
                className="w-full py-2 px-4 rounded-xl bg-surface-container-high text-on-surface-variant font-label text-label-sm flex items-center justify-center gap-2"
              >
                <LogOut className="w-4 h-4" />
                Sign Out ({currentUser.name})
              </button>
            </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
