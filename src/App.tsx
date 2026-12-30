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

const VALID_PAGES: PageId[] = [
  'dashboard',
  'my-bike',
  'expenses',
  'fuel',
  'odometer',
  'maintenance',
  'accessories',
  'documents',
  'timeline',
  'analytics',
  'reminders',
  'settings',
];

function parseHashPage(): { page: PageId; action?: string } {
  const raw = window.location.hash.replace(/^#/, '');
  const [pagePart, queryPart] = raw.split('?');
  const page = VALID_PAGES.includes(pagePart as PageId) ? (pagePart as PageId) : 'dashboard';
  const params = new URLSearchParams(queryPart || '');
  return { page, action: params.get('action') || undefined };
}

const MotoTrackAppInner: React.FC = () => {
  const { visitorTourDone, completeVisitorTour, currentUser, activeVehicle } = useMotoTrack();
  const initial = parseHashPage();
  const [activePage, setActivePage] = useState<PageId>(initial.page);
  const [searchQuery, setSearchQuery] = useState('');
  const [quickModal, setQuickModal] = useState<
    'expense' | 'fuel' | 'maintenance' | 'vehicle' | 'install' | null
  >(
    initial.action === 'add' &&
      (initial.page === 'expenses' || initial.page === 'fuel' || initial.page === 'maintenance')
      ? initial.page === 'expenses'
        ? 'expense'
        : initial.page
      : null
  );

  useEffect(() => {
    const onHashChange = () => {
      const parsed = parseHashPage();
      setActivePage(parsed.page);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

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
    window.location.hash = page;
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
