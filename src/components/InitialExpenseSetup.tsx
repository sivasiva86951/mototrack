import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, CheckCircle2, Receipt } from 'lucide-react';
import { useActiveVehicle } from '../store/MotoTrackContext';
import { DynamicExpenseForm } from './DynamicExpenseForm';

export const InitialExpenseSetup: React.FC = () => {
  const { activeVehicle, vehicleExpenses, setOnboardingState } = useActiveVehicle();
  const [choice, setChoice] = useState<'ask' | 'add'>('ask');
  const [savedNotice, setSavedNotice] = useState(false);

  const handleStartFresh = () => {
    setOnboardingState('FUEL_SETUP_PENDING');
  };

  return (
    <div className="min-h-screen bg-surface text-on-surface flex flex-col items-center justify-center p-4 sm:p-6">
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-2xl rounded-3xl bg-surface-container/95 backdrop-blur-xl border border-outline-variant/50 shadow-2xl overflow-hidden"
      >
        <header className="p-5 sm:p-6 border-b border-outline-variant/40 flex items-center justify-between gap-3">
          <div>
            <span className="text-xs font-mono text-primary uppercase tracking-wider">
              {activeVehicle.brand} {activeVehicle.model} · Setup
            </span>
            <h1 className="font-headline text-lg sm:text-xl font-bold text-on-surface mt-0.5">
              Would you like to add your previous expenses?
            </h1>
          </div>
          <button
            type="button"
            onClick={handleStartFresh}
            className="text-xs text-outline hover:text-on-surface shrink-0"
          >
            Skip for now
          </button>
        </header>

        {choice === 'ask' ? (
          <div className="p-5 sm:p-6 flex flex-col gap-5">
            <p className="text-sm text-on-surface-variant">
              You can record past expenses (purchase, down payment, registration, insurance,
              accessories, fuel, maintenance, repairs) or start tracking fresh from today.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <button
                type="button"
                onClick={() => setChoice('add')}
                className="p-5 rounded-2xl bg-primary-container/15 border border-primary-container/40 text-left flex flex-col gap-2 hover:bg-primary-container/20 transition-colors"
              >
                <Receipt className="w-6 h-6 text-primary" />
                <span className="text-base font-semibold text-on-surface">
                  1. Add Previous Expenses
                </span>
                <span className="text-xs text-on-surface-variant">
                  Category-smart forms for insurance, registration, fuel, service, or gear.
                </span>
              </button>

              <button
                type="button"
                onClick={handleStartFresh}
                className="p-5 rounded-2xl bg-surface-container-lowest border border-outline-variant/50 text-left flex flex-col gap-2 hover:border-outline-variant transition-colors"
              >
                <ArrowRight className="w-6 h-6 text-secondary" />
                <span className="text-base font-semibold text-on-surface">2. Start Fresh</span>
                <span className="text-xs text-on-surface-variant">
                  Skip historical expenses and start tracking from today.
                </span>
              </button>
            </div>
          </div>
        ) : (
          <div className="p-5 sm:p-6 flex flex-col gap-4">
            {savedNotice && (
              <div className="p-2.5 rounded-xl bg-success/15 border border-success/40 text-xs text-success flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4" />
                Expense saved! You can add another or continue to Fuel Setup.
              </div>
            )}

            <DynamicExpenseForm
              submitLabel="Add Expense Entry"
              onSuccess={() => {
                setSavedNotice(true);
                setTimeout(() => setSavedNotice(false), 2500);
              }}
            />

            <div className="flex items-center justify-between pt-3 border-t border-outline-variant/30">
              <span className="text-xs text-outline">
                {vehicleExpenses.length} expense(s) logged for this vehicle
              </span>
              <button
                type="button"
                onClick={handleStartFresh}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary-container text-on-primary text-sm font-semibold"
              >
                Continue to Fuel Setup
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </motion.div>
    </div>
  );
};
