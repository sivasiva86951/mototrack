import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Fuel,
  Gauge,
  Palette,
  Smartphone,
  Wrench,
} from 'lucide-react';

interface TourModalProps {
  onComplete: () => void;
  onSkip: () => void;
}

const TOUR_SLIDES = [
  {
    badge: 'Welcome to MotoTrack',
    title: 'Every Ride Has a Cost. Know Yours.',
    description:
      'Your personal vehicle ownership cockpit. Track purchase price, fuel or EV charging, maintenance, accessories, insurance, and real cost per km—all in one place.',
    icon: Gauge,
    highlights: [
      'Multi-vehicle garage (Bikes, Cars, Scooters & EVs)',
      '100% private — your data stays dynamically on your device',
      'Zero clutter, built for desktop and mobile',
    ],
  },
  {
    badge: 'Vehicle-Based Themes',
    title: 'A Cockpit That Matches Your Machine',
    description:
      'Choose your vehicle type and customize your cockpit palette. Switching vehicles in your garage instantly updates the entire app theme and telemetry units.',
    icon: Palette,
    highlights: [
      'Sport Carbon, Track Crimson, Touring Amber & Grand Tourer',
      'Volt Emerald theme for EVs with kWh & km/kWh tracking',
      'Instant theme switching in Settings or when adding a vehicle',
    ],
  },
  {
    badge: 'Smart Telemetry & Alerts',
    title: 'Accurate Mileage, Service & Reports',
    description:
      'Log meter readings, fuel refills, and garage visits in seconds. MotoTrack pools partial refills for true full-tank mileage and alerts you before service or insurance is due.',
    icon: Fuel,
    highlights: [
      'Full-tank-to-full-tank efficiency & cost/km calculations',
      'Automated service, oil, PUC & insurance reminders',
      'One-click CSV exports & printable PDF ownership reports',
    ],
  },
  {
    badge: 'Mobile App Ready',
    title: 'Open as a Native-Like App on Mobile',
    description:
      'Install MotoTrack directly to your Android or iPhone home screen. Log fuel at the pump or service at the workshop—even offline.',
    icon: Smartphone,
    highlights: [
      'Standalone mobile app mode with bottom quick-nav & FAB',
      'Offline support via built-in Service Worker',
      'JSON backup & restore whenever you switch devices',
    ],
  },
];

export const TourModal: React.FC<TourModalProps> = ({ onComplete, onSkip }) => {
  const [step, setStep] = useState(0);
  const current = TOUR_SLIDES[step];
  const Icon = current.icon;
  const isLast = step === TOUR_SLIDES.length - 1;

  return (
    <div className="min-h-screen bg-surface text-on-surface flex flex-col items-center justify-center p-4 sm:p-6 relative overflow-x-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -top-32 left-1/3 w-96 h-96 rounded-full bg-primary-container/15 blur-3xl"
      />

      <div className="w-full max-w-xl rounded-2xl bg-surface-container/95 backdrop-blur-md border border-outline-variant/50 shadow-2xl overflow-hidden animate-cockpit-in">
        {/* Header with Skip Tour button */}
        <header className="px-6 py-4 border-b border-outline-variant/40 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-primary-container text-surface-container-lowest flex items-center justify-center">
              <Gauge className="w-4 h-4" />
            </div>
            <span className="font-headline text-title-md font-semibold text-on-surface">
              MotoTrack Tour
            </span>
          </div>

          <button
            type="button"
            onClick={onSkip}
            className="px-3.5 py-1.5 rounded-full bg-surface-container-high text-on-surface-variant hover:text-on-surface border border-outline-variant/50 text-label-sm font-medium transition-colors"
          >
            Skip Tour
          </button>
        </header>

        {/* Slide Content */}
        <div className="p-6 sm:p-8 flex flex-col gap-6">
          <div className="flex items-center justify-between">
            <span className="px-3 py-1 rounded-full bg-primary-container/15 text-primary border border-primary-container/30 font-label text-label-sm font-medium">
              {current.badge}
            </span>
            <span className="font-mono text-mono-sm text-outline">
              {step + 1} / {TOUR_SLIDES.length}
            </span>
          </div>

          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-primary-container/15 border border-primary-container/30 text-primary flex items-center justify-center shrink-0">
              <Icon className="w-6 h-6" />
            </div>
            <div className="flex flex-col gap-2">
              <h1 className="font-headline text-headline-md font-bold text-on-surface">
                {current.title}
              </h1>
              <p className="text-body-md text-on-surface-variant leading-relaxed">
                {current.description}
              </p>
            </div>
          </div>

          <div className="rounded-xl bg-surface-container-low border border-outline-variant/30 p-4 flex flex-col gap-2.5">
            {current.highlights.map((item) => (
              <div key={item} className="flex items-center gap-2.5 text-body-sm text-on-surface">
                <span className="w-1.5 h-1.5 rounded-full bg-primary-container shrink-0" />
                <span>{item}</span>
              </div>
            ))}
          </div>

          {/* Step Dots */}
          <div className="flex items-center justify-center gap-2">
            {TOUR_SLIDES.map((_, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setStep(idx)}
                aria-label={`Go to slide ${idx + 1}`}
                className={`h-2 rounded-full transition-all ${
                  idx === step ? 'w-7 bg-primary-container' : 'w-2 bg-outline-variant'
                }`}
              />
            ))}
          </div>
        </div>

        {/* Footer Controls */}
        <footer className="px-6 py-4 bg-surface-container-low border-t border-outline-variant/40 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setStep((s) => Math.max(0, s - 1))}
            disabled={step === 0}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-surface-container-high text-on-surface border border-outline-variant/50 font-label text-label-lg disabled:opacity-40"
          >
            <ArrowLeft className="w-4 h-4" />
            Back
          </button>

          {isLast ? (
            <button
              type="button"
              onClick={onComplete}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary-container text-surface-container-lowest font-label text-label-lg font-semibold hover:opacity-90"
            >
              Add My Vehicle
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setStep((s) => Math.min(TOUR_SLIDES.length - 1, s + 1))}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary-container text-surface-container-lowest font-label text-label-lg font-semibold hover:opacity-90"
            >
              Next
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </footer>
      </div>

      {/* Subtle feature icons strip */}
      <div className="mt-6 flex items-center gap-6 text-outline text-label-sm">
        <span className="flex items-center gap-1.5">
          <Fuel className="w-3.5 h-3.5" /> Mileage
        </span>
        <span className="flex items-center gap-1.5">
          <Wrench className="w-3.5 h-3.5" /> Service
        </span>
        <span className="flex items-center gap-1.5">
          <BarChart3 className="w-3.5 h-3.5" /> Reports
        </span>
      </div>
    </div>
  );
};
