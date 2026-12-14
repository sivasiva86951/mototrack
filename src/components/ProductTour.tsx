import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  BellRing,
  Bike,
  Car,
  Fuel,
  Gauge,
  Receipt,
  Sparkles,
  Truck,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { MotoTrackIcon } from './MotoTrackLogo';

interface ProductTourProps {
  onFinish: () => void;
  onSkip: () => void;
}

const TOUR_STEPS = [
  {
    step: 1,
    badge: 'Step 1 of 5 · Your Vehicles',
    title: 'All Your Vehicles. One Dashboard.',
    description:
      'Manage your motorcycles, cars, scooters and electric vehicles from one place.',
    icon: Bike,
  },
  {
    step: 2,
    badge: 'Step 2 of 5 · Track Every Expense',
    title: 'Know Where Every Rupee Goes.',
    description:
      'Record fuel, repairs, maintenance, insurance, accessories, EMI and other ownership costs.',
    icon: Receipt,
  },
  {
    step: 3,
    badge: 'Step 3 of 5 · Fuel & Mileage',
    title: "Understand Your Vehicle's Performance.",
    description:
      'Track odometer readings, fuel refills, mileage, fuel prices and running cost per kilometre.',
    icon: Fuel,
  },
  {
    step: 4,
    badge: 'Step 4 of 5 · Maintenance',
    title: 'Never Miss Important Maintenance.',
    description:
      'Maintain complete service history and receive reminders for upcoming maintenance, insurance and document renewals.',
    icon: Wrench,
  },
  {
    step: 5,
    badge: 'Step 5 of 5 · Analytics',
    title: 'Understand Your Ownership Cost.',
    description:
      'Get insights into total spending, monthly expenses, fuel efficiency and cost per kilometre.',
    icon: BarChart3,
  },
];

export const ProductTour: React.FC<ProductTourProps> = ({ onFinish, onSkip }) => {
  // -1 = Welcome Screen, 0..4 = Tour Steps 1..5
  const [stepIdx, setStepIdx] = useState<number>(-1);

  if (stepIdx === -1) {
    return (
      <div className="min-h-screen bg-[#10131A] text-[#E0E2EC] flex flex-col justify-between p-5 sm:p-8 relative overflow-hidden">
        {/* Ambient glows */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-40 left-1/4 w-[500px] h-[500px] rounded-full bg-[#FF5A1F]/15 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-40 right-1/4 w-[420px] h-[420px] rounded-full bg-[#3B82F6]/10 blur-3xl"
        />

        {/* Top Bar */}
        <header className="relative z-10 max-w-6xl w-full mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#FF5A1F] text-[#0B0E15] flex items-center justify-center shadow-lg">
              <Gauge className="w-5 h-5" />
            </div>
            <div>
              <span className="font-headline font-bold tracking-wider text-base text-white">
                Moto<span className="text-[#FF5A1F]">Track</span>
              </span>
              <p className="text-xs text-[#A9ABB4]">Every Vehicle. Every Expense. One Place.</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onSkip}
            className="px-4 py-2 rounded-full bg-[#1D2027]/90 border border-[#44474F]/60 text-sm text-[#A9ABB4] hover:text-white transition-colors"
          >
            Skip Introduction
          </button>
        </header>

        {/* Hero Center */}
        <main className="relative z-10 max-w-5xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-center my-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="lg:col-span-7 flex flex-col gap-5"
          >
            <span className="inline-flex items-center gap-2 self-start px-3.5 py-1.5 rounded-full bg-[#FF5A1F]/15 border border-[#FF5A1F]/35 text-[#FFB59E] text-xs font-medium uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5 text-[#FF5A1F]" />
              MotoTrack
            </span>

            <h1 className="font-headline text-3xl sm:text-5xl font-extrabold text-white leading-tight tracking-tight">
              Your Vehicles. Your Expenses. Your Complete Ownership Story.
            </h1>

            <p className="text-base sm:text-lg text-[#A9ABB4] max-w-xl leading-relaxed">
              Take control of every vehicle you own. Track fuel, mileage, maintenance, insurance and
              every expense in one place.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={onFinish}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#FF5A1F] text-[#0B0E15] font-semibold text-sm hover:brightness-110 transition-all shadow-lg shadow-[#FF5A1F]/20"
              >
                Get Started
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => setStepIdx(0)}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#1D2027] text-white border border-[#44474F]/70 font-semibold text-sm hover:bg-[#272A31] transition-all"
              >
                Explore Features
              </button>

              <button
                type="button"
                onClick={onSkip}
                className="px-4 py-3 text-sm text-[#A9ABB4] hover:text-white transition-colors"
              >
                Skip Introduction
              </button>
            </div>
          </motion.div>

          {/* Animated Vehicle Cockpit Visual */}
          <motion.div
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, delay: 0.1 }}
            className="lg:col-span-5"
          >
            <div className="rounded-3xl bg-[#191C23]/80 backdrop-blur-xl border border-[#44474F]/50 p-6 shadow-2xl flex flex-col gap-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono text-[#FFB59E] uppercase tracking-wider">
                  Multi-Vehicle Platform
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-[#4ADE80]/15 text-[#4ADE80] text-xs font-medium">
                  Zero Demo Data
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {[
                  { icon: Bike, label: 'Motorcycles', color: '#FF5A1F' },
                  { icon: Car, label: 'Cars & SUVs', color: '#3B82F6' },
                  { icon: Zap, label: 'Electric EVs', color: '#10B981' },
                  { icon: Truck, label: 'Commercial', color: '#F59E0B' },
                ].map((item, i) => {
                  const Icon = item.icon;
                  return (
                    <motion.div
                      key={item.label}
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.2 + i * 0.08 }}
                      className="rounded-2xl bg-[#10131A] border border-[#44474F]/40 p-4 flex flex-col gap-2"
                    >
                      <div
                        className="w-9 h-9 rounded-xl flex items-center justify-center"
                        style={{ backgroundColor: `${item.color}22`, color: item.color }}
                      >
                        <Icon className="w-5 h-5" />
                      </div>
                      <span className="text-sm font-medium text-white">{item.label}</span>
                    </motion.div>
                  );
                })}
              </div>

              <p className="text-xs text-[#8E9099] text-center">
                Adaptive vehicle themes · Real calculations · Offline PWA
              </p>
            </div>
          </motion.div>
        </main>

        <footer className="relative z-10 max-w-6xl w-full mx-auto text-center text-xs text-[#8E9099]">
          MotoTrack · Every Vehicle. Every Expense. One Place.
        </footer>
      </div>
    );
  }

  const current = TOUR_STEPS[stepIdx];
  const progressPct = ((stepIdx + 1) / TOUR_STEPS.length) * 100;

  return (
    <div className="min-h-screen bg-[#10131A] text-[#E0E2EC] flex flex-col items-center justify-center p-4 sm:p-6 relative overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-32 left-1/3 w-96 h-96 rounded-full bg-[#FF5A1F]/15 blur-3xl"
      />

      <div className="w-full max-w-2xl rounded-3xl bg-[#191C23]/95 backdrop-blur-xl border border-[#44474F]/50 shadow-2xl overflow-hidden">
        {/* Top Header */}
        <header className="px-6 py-4 border-b border-[#44474F]/40 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <MotoTrackIcon size={32} />
            <span className="font-headline font-bold text-sm tracking-wide text-white">
              Moto<span className="text-[#FF5A1F]">Track</span>
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onSkip}
              className="px-3.5 py-1.5 rounded-full bg-[#272A31] text-[#A9ABB4] hover:text-white text-xs font-medium transition-colors"
            >
              Skip Tour
            </button>
            <button
              type="button"
              onClick={onSkip}
              aria-label="Close tour"
              className="w-8 h-8 rounded-lg bg-[#272A31] text-[#A9ABB4] hover:text-white flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Animated Progress Bar */}
        <div className="w-full h-1 bg-[#0B0E15]">
          <motion.div
            className="h-full bg-[#FF5A1F]"
            initial={false}
            animate={{ width: `${progressPct}%` }}
            transition={{ duration: 0.3 }}
          />
        </div>

        {/* Step Body */}
        <div className="p-6 sm:p-8">
          <AnimatePresence mode="wait">
            <motion.div
              key={current.step}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.25 }}
              className="flex flex-col gap-6"
            >
              <div className="flex items-center justify-between">
                <span className="px-3 py-1 rounded-full bg-[#FF5A1F]/15 text-[#FFB59E] border border-[#FF5A1F]/30 text-xs font-medium">
                  {current.badge}
                </span>
                <span className="font-mono text-xs text-[#8E9099]">
                  {current.step} / {TOUR_STEPS.length}
                </span>
              </div>

              <div>
                <h2 className="font-headline text-2xl sm:text-3xl font-bold text-white">
                  {current.title}
                </h2>
                <p className="text-sm sm:text-base text-[#A9ABB4] mt-2 leading-relaxed">
                  {current.description}
                </p>
              </div>

              {/* Step-Specific Visuals */}
              {current.step === 1 && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {[
                    { icon: Bike, name: 'Motorcycle' },
                    { icon: Car, name: 'Car & SUV' },
                    { icon: Zap, name: 'Electric EV' },
                    { icon: Truck, name: 'Commercial' },
                  ].map((v) => {
                    const VIcon = v.icon;
                    return (
                      <div
                        key={v.name}
                        className="rounded-2xl bg-[#10131A] border border-[#44474F]/50 p-4 flex flex-col items-center gap-2 text-center"
                      >
                        <VIcon className="w-6 h-6 text-[#FF5A1F]" />
                        <span className="text-xs font-medium text-white">{v.name}</span>
                      </div>
                    );
                  })}
                </div>
              )}

              {current.step === 2 && (
                <div className="rounded-2xl bg-[#10131A] border border-[#44474F]/60 p-4 flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#39485A] text-[#D4E4FA] font-medium">
                      Product Illustration — Not Actual User Data
                    </span>
                    <Receipt className="w-4 h-4 text-[#FF5A1F]" />
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-xs">
                    <div className="p-2.5 rounded-xl bg-[#1D2027]">
                      <span className="text-[#8E9099] block">Category</span>
                      <span className="text-white font-medium">Insurance / Fuel</span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-[#1D2027]">
                      <span className="text-[#8E9099] block">Odometer</span>
                      <span className="font-mono text-white">Meter Reading</span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-[#1D2027]">
                      <span className="text-[#8E9099] block">Receipt</span>
                      <span className="text-[#4ADE80] font-medium">Attached</span>
                    </div>
                  </div>
                </div>
              )}

              {current.step === 3 && (
                <div className="rounded-2xl bg-[#10131A] border border-[#44474F]/60 p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="p-3 rounded-xl bg-[#1D2027]">
                    <span className="text-xs text-[#8E9099]">Combustion</span>
                    <p className="text-sm font-semibold text-white mt-0.5">Full-to-Full km/l</p>
                  </div>
                  <div className="p-3 rounded-xl bg-[#1D2027]">
                    <span className="text-xs text-[#8E9099]">Electric EV</span>
                    <p className="text-sm font-semibold text-[#10B981] mt-0.5">km/kWh &amp; Cost/km</p>
                  </div>
                  <div className="p-3 rounded-xl bg-[#1D2027]">
                    <span className="text-xs text-[#8E9099]">Odometer Log</span>
                    <p className="text-sm font-semibold text-[#FFB59E] mt-0.5">Verified Readings</p>
                  </div>
                </div>
              )}

              {current.step === 4 && (
                <div className="rounded-2xl bg-[#10131A] border border-[#44474F]/60 p-4 flex items-center gap-4">
                  <div className="w-11 h-11 rounded-xl bg-[#FBBF24]/15 text-[#FBBF24] flex items-center justify-center shrink-0">
                    <BellRing className="w-5 h-5" />
                  </div>
                  <div className="text-sm text-[#A9ABB4]">
                    Automated reminders track your <strong className="text-white">Service Intervals</strong>,{' '}
                    <strong className="text-white">Insurance Expiry</strong>, and{' '}
                    <strong className="text-white">PUC Renewals</strong> based on your actual readings.
                  </div>
                </div>
              )}

              {current.step === 5 && (
                <div className="rounded-2xl bg-[#10131A] border border-[#44474F]/60 p-4 grid grid-cols-3 gap-3 text-center">
                  <div className="p-3 rounded-xl bg-[#1D2027]">
                    <span className="text-xs text-[#8E9099] block">Monthly</span>
                    <span className="text-sm font-semibold text-white">Spend Trends</span>
                  </div>
                  <div className="p-3 rounded-xl bg-[#1D2027]">
                    <span className="text-xs text-[#8E9099] block">Efficiency</span>
                    <span className="text-sm font-semibold text-[#FF5A1F]">Cost / km</span>
                  </div>
                  <div className="p-3 rounded-xl bg-[#1D2027]">
                    <span className="text-xs text-[#8E9099] block">Garage</span>
                    <span className="text-sm font-semibold text-[#B9C8DE]">Vehicle Compare</span>
                  </div>
                </div>
              )}

              {/* Step Dots */}
              <div className="flex items-center justify-center gap-2 pt-1">
                {TOUR_STEPS.map((s, idx) => (
                  <button
                    key={s.step}
                    type="button"
                    onClick={() => setStepIdx(idx)}
                    aria-label={`Step ${s.step}`}
                    className={`h-2 rounded-full transition-all ${
                      idx === stepIdx ? 'w-7 bg-[#FF5A1F]' : 'w-2 bg-[#44474F]'
                    }`}
                  />
                ))}
              </div>
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Footer Navigation */}
        <footer className="px-6 py-4 bg-[#10131A]/70 border-t border-[#44474F]/40 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setStepIdx((s) => (s === 0 ? -1 : s - 1))}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#272A31] text-white border border-[#44474F]/60 text-sm font-medium"
          >
            <ArrowLeft className="w-4 h-4" />
            Back
          </button>

          {stepIdx === TOUR_STEPS.length - 1 ? (
            <button
              type="button"
              onClick={onFinish}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#FF5A1F] text-[#0B0E15] text-sm font-semibold hover:brightness-110"
            >
              Continue to Sign Up
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setStepIdx((s) => s + 1)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#FF5A1F] text-[#0B0E15] text-sm font-semibold hover:brightness-110"
            >
              Continue
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </footer>
      </div>
    </div>
  );
};
