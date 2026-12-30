import React, { useEffect, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { Toaster } from 'sonner';
import { AppShell } from './components/AppShell';
import { AuthScreen } from './components/AuthScreen';
import { InitialExpenseSetup } from './components/InitialExpenseSetup';
import { InitialFuelSetup } from './components/InitialFuelSetup';
import { ProductTour } from './components/ProductTour';
import {
  AddExpenseModal,
  AddFuelModal,
  AddMaintenanceModal,
  AddVehicleModal,
  InstallPwaModal,
} from './components/QuickModals';
import { VehicleWizard } from './components/VehicleWizard';
import { AccessoriesPage } from './pages/AccessoriesPage';
import { AnalyticsReportsPage } from './pages/AnalyticsReportsPage';
import { DashboardPage } from './pages/DashboardPage';
import { DocumentsPage } from './pages/DocumentsPage';
import { ExpensesPage } from './pages/ExpensesPage';
import { FuelMileagePage } from './pages/FuelMileagePage';
import { MaintenancePage } from './pages/MaintenancePage';
import { MyBikePage } from './pages/MyBikePage';
import { OdometerPage } from './pages/OdometerPage';
import { RemindersPage } from './pages/RemindersPage';
import { SettingsPage } from './pages/SettingsPage';
import { TimelinePage } from './pages/TimelinePage';
import { MotoTrackProvider, useMotoTrack } from './store/MotoTrackContext';
import type { PageId } from './types';
import {
  decryptRoutePath,
  encryptRoutePath,
  isEncryptedPathname,
  parseLegacyHashRoute,
} from './utils/urlCrypto';

function actionToQuickModal(
  page: PageId,
  action?: string
): 'expense' | 'fuel' | 'maintenance' | null {
  if (action !== 'add') return null;
  if (page === 'expenses') return 'expense';
  if (page === 'fuel' || page === 'maintenance') return page;
  return null;
}

const MotoTrackAppInner: React.FC = () => {
  const { visitorTourDone, completeVisitorTour, currentUser, activeVehicle } = useMotoTrack();
  const initialLegacy = parseLegacyHashRoute(window.location.hash);
  const needsAsyncDecrypt = isEncryptedPathname(window.location.pathname) && !initialLegacy;
  const [routeResolved, setRouteResolved] = useState(!needsAsyncDecrypt);
  const [activePage, setActivePage] = useState<PageId>(initialLegacy?.page ?? 'dashboard');
  const [searchQuery, setSearchQuery] = useState('');
  const [quickModal, setQuickModal] = useState<
    'expense' | 'fuel' | 'maintenance' | 'vehicle' | 'install' | null
  >(actionToQuickModal(initialLegacy?.page ?? 'dashboard', initialLegacy?.action));

  useEffect(() => {
    let active = true;

    const resolveCurrentUrl = async (replaceIfPlain: boolean) => {
      const legacy = parseLegacyHashRoute(window.location.hash);
      if (legacy) {
        if (!active) return;
        setActivePage(legacy.page);
        const modal = actionToQuickModal(legacy.page, legacy.action);
        if (modal) setQuickModal(modal);
        const encrypted = await encryptRoutePath(legacy);
        if (active) {
          window.history.replaceState(null, '', encrypted);
          setRouteResolved(true);
        }
        return;
      }

      if (isEncryptedPathname(window.location.pathname)) {
        const decrypted = await decryptRoutePath(window.location.pathname);
        if (!active) return;
        if (decrypted) {
          setActivePage(decrypted.page);
          const modal = actionToQuickModal(decrypted.page, decrypted.action);
          if (modal) setQuickModal(modal);
        } else {
          setActivePage('dashboard');
          const encrypted = await encryptRoutePath({ page: 'dashboard' });
          if (active) window.history.replaceState(null, '', encrypted);
        }
        setRouteResolved(true);
        return;
      }

      if (replaceIfPlain) {
        const encrypted = await encryptRoutePath({ page: 'dashboard' });
        if (active) window.history.replaceState(null, '', encrypted);
      } else {
        setActivePage('dashboard');
      }
      if (active) setRouteResolved(true);
    };

    void resolveCurrentUrl(true);

    const onPopState = () => {
      void resolveCurrentUrl(false);
    };
    const onHashChange = () => {
      void resolveCurrentUrl(true);
    };
    window.addEventListener('popstate', onPopState);
    window.addEventListener('hashchange', onHashChange);
    return () => {
      active = false;
      window.removeEventListener('popstate', onPopState);
      window.removeEventListener('hashchange', onHashChange);
    };
  }, []);

  if (!routeResolved) {
    return null;
  }

  // 1. First Visit: Product Introduction & Tour
  if (!visitorTourDone) {
    return <ProductTour onFinish={completeVisitorTour} onSkip={completeVisitorTour} />;
  }

  // 2. Authentication
  if (!currentUser) {
    return <AuthScreen />;
  }

  // 3. Vehicle Setup Pending (or no active vehicle)
  if (currentUser.onboardingState === 'VEHICLE_SETUP_PENDING' || !activeVehicle) {
    return <VehicleWizard />;
  }

  // 4. Initial Expense Setup Pending
  if (currentUser.onboardingState === 'EXPENSE_SETUP_PENDING') {
    return <InitialExpenseSetup />;
  }

  // 5. Initial Fuel / Charging Setup Pending
  if (currentUser.onboardingState === 'FUEL_SETUP_PENDING') {
    return <InitialFuelSetup />;
  }

  // 6. Personalized Dashboard & Full App
  const navigate = (page: PageId) => {
    setActivePage(page);
    void encryptRoutePath({ page }).then((encryptedPath) => {
      window.history.pushState(null, '', encryptedPath);
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <>
      <AppShell
        activePage={activePage}
        onNavigate={navigate}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onOpenQuickAdd={(type) => setQuickModal(type)}
        onOpenInstallGuide={() => setQuickModal('install')}
      >
        <AnimatePresence mode="wait">
          <motion.div
            key={`${activePage}_${activeVehicle.id}`}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16, ease: [0.2, 0, 0, 1] }}
            className={
              activePage === 'dashboard' ||
              activePage === 'my-bike' ||
              activePage === 'maintenance' ||
              activePage === 'analytics' ||
              activePage === 'settings'
                ? 'flex-1 min-h-0 overflow-y-auto overscroll-contain flex flex-col gap-2.5 sm:gap-3 pr-0.5 pb-4 lg:pb-1'
                : 'flex-1 min-h-0 overflow-hidden flex flex-col gap-2.5 sm:gap-3'
            }
          >
            {activePage === 'dashboard' && (
              <DashboardPage
                searchQuery={searchQuery}
                onNavigate={navigate}
                onOpenQuickAdd={(type) => setQuickModal(type)}
              />
            )}
            {activePage === 'my-bike' && (
              <MyBikePage onNavigate={navigate} onOpenAddVehicle={() => setQuickModal('vehicle')} />
            )}
            {activePage === 'expenses' && (
              <ExpensesPage globalSearch={searchQuery} onOpenAddExpense={() => setQuickModal('expense')} />
            )}
            {activePage === 'fuel' && (
              <FuelMileagePage onOpenAddFuel={() => setQuickModal('fuel')} />
            )}
            {activePage === 'odometer' && <OdometerPage />}
            {activePage === 'maintenance' && (
              <MaintenancePage onOpenAddMaintenance={() => setQuickModal('maintenance')} />
            )}
            {activePage === 'accessories' && <AccessoriesPage />}
            {activePage === 'documents' && <DocumentsPage />}
            {activePage === 'timeline' && <TimelinePage />}
            {activePage === 'analytics' && <AnalyticsReportsPage />}
            {activePage === 'reminders' && <RemindersPage onNavigate={navigate} />}
            {activePage === 'settings' && <SettingsPage />}
          </motion.div>
        </AnimatePresence>
      </AppShell>

      <AnimatePresence>
        {quickModal === 'expense' && <AddExpenseModal onClose={() => setQuickModal(null)} />}
        {quickModal === 'fuel' && <AddFuelModal onClose={() => setQuickModal(null)} />}
        {quickModal === 'maintenance' && <AddMaintenanceModal onClose={() => setQuickModal(null)} />}
        {quickModal === 'vehicle' && <AddVehicleModal onClose={() => setQuickModal(null)} />}
        {quickModal === 'install' && <InstallPwaModal onClose={() => setQuickModal(null)} />}
      </AnimatePresence>
      <Toaster
        position="bottom-right"
        theme={currentUser.colorMode === 'light' ? 'light' : 'dark'}
        richColors
        closeButton
        mobileOffset={{ bottom: 72, left: 12, right: 12 }}
      />
    </>
  );
};

export function App() {
  return (
    <MotionConfig reducedMotion="user">
      <MotoTrackProvider>
        <MotoTrackAppInner />
      </MotoTrackProvider>
    </MotionConfig>
  );
}

export default App;
