import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { FileSearch } from 'lucide-react';
import type { DocumentProcessingJob } from '../types';

interface ManualExtractionLoaderProps {
  job: DocumentProcessingJob;
}

export const ManualExtractionLoader: React.FC<ManualExtractionLoaderProps> = ({ job }) => {
  const [elapsedSec, setElapsedSec] = useState(0);

  useEffect(() => {
    const startMs = new Date(job.createdAt).getTime();
    const timer = setInterval(() => {
      setElapsedSec(Math.max(0, Math.floor((Date.now() - startMs) / 1000)));
    }, 500);
    return () => clearInterval(timer);
  }, [job.createdAt]);

  return (
    <div className="rounded-2xl bg-surface-container/90 border border-primary-container/40 p-5 flex flex-col gap-4 shadow-lg">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="relative w-12 h-12 rounded-2xl bg-primary-container/15 text-primary flex items-center justify-center overflow-hidden border border-primary-container/30 shrink-0">
            <FileSearch className="w-6 h-6" />
            <motion.div
              aria-hidden="true"
              className="absolute inset-x-0 h-0.5 bg-primary-container shadow-[0_0_8px_var(--rl-primary-container)]"
              animate={{ top: ['10%', '88%', '10%'] }}
              transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
            />
          </div>
          <div>
            <h2 className="font-headline text-title-md font-bold text-on-surface">
              Analyzing Your Vehicle Manual
            </h2>
            <p className="text-xs text-on-surface-variant mt-0.5">
              MotoTrack is reading your owner&apos;s manual and extracting important vehicle
              specifications and maintenance schedules.
            </p>
          </div>
        </div>
        <span className="font-mono text-xs text-primary whitespace-nowrap">
          {elapsedSec}s elapsed
        </span>
      </div>

      {/* Progress Bar (Real or Indeterminate) */}
      <div className="flex flex-col gap-2">
        <div className="grid grid-cols-4 gap-1.5 text-[10px] font-medium">
          {[
            { label: 'Uploading', active: job.stageIndex <= 1 },
            { label: 'Extracting', active: job.stageIndex >= 2 && job.stageIndex <= 6 },
            { label: 'Validating', active: job.stageIndex >= 7 && job.stageIndex <= 8 },
            { label: 'Completed', active: job.stageIndex >= 9 || job.status === 'Review Required' || job.status === 'Approved' },
          ].map((phase) => (
            <div
              key={phase.label}
              className={`px-2 py-1 rounded-lg text-center border transition-colors ${
                phase.active
                  ? 'bg-primary-container/20 border-primary-container/50 text-primary'
                  : 'bg-surface-container-lowest border-outline-variant/30 text-outline'
              }`}
            >
              {phase.label}
            </div>
          ))}
        </div>
        <div className="flex items-center justify-between text-xs">
          <span className="text-on-surface font-medium">
            Stage {job.stageIndex + 1} of {job.totalStages}: {job.stage}
          </span>
          {job.progressPct !== null && (
            <span className="font-mono text-primary">{job.progressPct}%</span>
          )}
        </div>
        <div className="w-full h-2 rounded-full bg-surface-container-lowest overflow-hidden relative">
          {job.progressPct !== null ? (
            <motion.div
              className="h-full bg-primary-container rounded-full"
              initial={false}
              animate={{ width: `${job.progressPct}%` }}
              transition={{ duration: 0.25 }}
            />
          ) : (
            <motion.div
              className="h-full w-1/3 bg-primary-container rounded-full absolute"
              animate={{ left: ['-35%', '100%'] }}
              transition={{ duration: 1.2, repeat: Infinity, ease: 'easeInOut' }}
            />
          )}
        </div>
      </div>
    </div>
  );
};
