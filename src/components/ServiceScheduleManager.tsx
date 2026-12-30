import React, { useState } from 'react';
import { BookOpen, Check, Plus, Trash2, Upload } from 'lucide-react';
import { useActiveVehicle } from '../store/MotoTrackContext';
import type { ServiceScheduleItem } from '../types';
import {
  getDefaultScheduleForVehicle,
  parseManualScheduleText,
  validateServiceScheduleItem,
} from '../utils/maintenanceEngine';
import { toast } from 'sonner';
import { ModalWrapper } from './QuickModals';
import { ShadcnSelect } from './ui/select';

interface ServiceScheduleManagerProps {
  onClose: () => void;
}

export const ServiceScheduleManager: React.FC<ServiceScheduleManagerProps> = ({ onClose }) => {
  const { activeVehicle, updateVehicleSchedule } = useActiveVehicle();

  const [items, setItems] = useState<ServiceScheduleItem[]>(() =>
    activeVehicle.serviceSchedule && activeVehicle.serviceSchedule.length > 0
      ? [...activeVehicle.serviceSchedule]
      : getDefaultScheduleForVehicle(activeVehicle.vehicleType)
  );

  const [tab, setTab] = useState<'edit' | 'import'>('edit');
  const [manualText, setManualText] = useState('');
  const [draftExtracted, setDraftExtracted] = useState<ServiceScheduleItem[]>([]);

  // New schedule item form
  const [title, setTitle] = useState('');
  const [minOdo, setMinOdo] = useState('');
  const [maxOdo, setMaxOdo] = useState('');
  const [minDays, setMinDays] = useState('');
  const [maxDays, setMaxDays] = useState('');
  const [anchorType, setAnchorType] = useState<'purchase' | 'previous_service'>('previous_service');
  const [oilSpec, setOilSpec] = useState('');
  const [manualRef, setManualRef] = useState('');
  const [manualPage, setManualPage] = useState('');

  const handleAddItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    if (minOdo !== '' || maxOdo !== '') {
      const check = validateServiceScheduleItem({
        title: title.trim(),
        minOdometer: minOdo ? Number(minOdo) : 0,
        maxOdometer: maxOdo ? Number(maxOdo) : minOdo ? Number(minOdo) + 1 : 1,
        minDays: minDays ? Number(minDays) : undefined,
        maxDays: maxDays ? Number(maxDays) : undefined,
      });
      if (!check.ok) {
        toast.error(check.error || 'Invalid service step range.');
        return;
      }
    }
    const nextNum = items.length > 0 ? Math.max(...items.map((i) => i.serviceNumber)) + 1 : 1;
    const newItem: ServiceScheduleItem = {
      id: 'sched_' + Date.now(),
      serviceNumber: nextNum,
      title: title.trim(),
      minOdometer: minOdo ? Number(minOdo) : undefined,
      maxOdometer: maxOdo ? Number(maxOdo) : minOdo ? Number(minOdo) : undefined,
      minDays: minDays ? Number(minDays) : undefined,
      maxDays: maxDays ? Number(maxDays) : minDays ? Number(minDays) : undefined,
      anchorType,
      description: oilSpec ? `Oil: ${oilSpec}` : 'Custom manufacturer schedule',
      oilSpec: oilSpec.trim() || undefined,
      manualRef: manualRef.trim() || undefined,
      manualPage: manualPage.trim() || undefined,
      verified: true,
    };
    setItems((prev) => [...prev, newItem]);
    setTitle('');
    setMinOdo('');
    setMaxOdo('');
    setMinDays('');
    setMaxDays('');
    setOilSpec('');
    setManualRef('');
    setManualPage('');
  };

  const handleParseManual = () => {
    const parsed = parseManualScheduleText(manualText);
    setDraftExtracted(parsed);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setManualText(reader.result);
        setDraftExtracted(parseManualScheduleText(reader.result));
      }
    };
    reader.readAsText(file);
  };

  const handleConfirmImport = () => {
    const confirmed = draftExtracted.map((d) => ({ ...d, verified: true }));
    setItems(confirmed);
    setDraftExtracted([]);
    setTab('edit');
  };

  const handleSaveAll = () => {
    updateVehicleSchedule(activeVehicle.id, items);
    onClose();
  };

  return (
    <ModalWrapper
      title={`Service Schedule · ${activeVehicle.brand} ${activeVehicle.model} (${activeVehicle.year})`}
      subtitle="Configure manufacturer-specific intervals or import from your owner's manual."
      onClose={onClose}
    >
      <div className="p-5 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="grid grid-cols-2 p-1 rounded-xl bg-surface-container-lowest border border-outline-variant/40 flex-1">
            <button
              type="button"
              onClick={() => setTab('edit')}
              className={`py-2 rounded-lg text-xs font-medium ${
                tab === 'edit' ? 'bg-primary-container text-on-primary' : 'text-on-surface-variant'
              }`}
            >
              Schedule Editor ({items.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('import')}
              className={`py-2 rounded-lg text-xs font-medium flex items-center justify-center gap-1.5 ${
                tab === 'import' ? 'bg-primary-container text-on-primary' : 'text-on-surface-variant'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              Import Owner Manual
            </button>
          </div>
        </div>

        {tab === 'edit' ? (
          <>
            <div className="flex flex-col gap-2 max-h-56 overflow-y-auto">
              {items.map((item) => (
                <div
                  key={item.id}
                  className="p-3 rounded-xl bg-surface-container-lowest border border-outline-variant/40 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-on-surface">
                      #{item.serviceNumber} · {item.title}{' '}
                      {item.completed && (
                        <span className="text-xs text-success font-normal">(Completed)</span>
                      )}
                    </div>
                    <div className="text-xs text-outline font-mono">
                      {item.minOdometer !== undefined
                        ? `${item.minOdometer}–${item.maxOdometer ?? item.minOdometer} km`
                        : 'No km limit'}{' '}
                      ·{' '}
                      {item.kmOnly
                        ? 'KM only'
                        : item.minDays !== undefined
                          ? `${item.minDays}–${item.maxDays ?? item.minDays} days`
                          : 'No day limit'}{' '}
                      · From {item.anchorType === 'purchase' ? 'Purchase' : 'Prev Service'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setItems((prev) => prev.filter((i) => i.id !== item.id))}
                    className="p-1.5 text-outline hover:text-error"
                    aria-label="Remove schedule item"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>

            <form
              onSubmit={handleAddItem}
              className="p-3.5 rounded-2xl bg-surface-container-low border border-outline-variant/40 flex flex-col gap-3"
            >
              <span className="text-xs font-semibold text-primary">Add Schedule Step</span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Service Title (e.g. 4th Service)"
                  className="rounded-xl bg-surface-container-lowest border border-outline-variant/60 px-3 py-1.5 text-xs text-on-surface"
                />
                <ShadcnSelect
                  value={anchorType}
                  onValueChange={(v) => setAnchorType(v as 'purchase' | 'previous_service')}
                  options={[
                    { value: 'purchase', label: 'From Purchase Date' },
                    { value: 'previous_service', label: 'From Previous Service' },
                  ]}
                />
                <input
                  type="number"
                  min="0"
                  value={minOdo}
                  onChange={(e) => setMinOdo(e.target.value)}
                  placeholder="Min km (e.g. 500)"
                  className="h-[34px] rounded-lg bg-surface-container-lowest border border-input px-2.5 font-mono text-xs text-on-surface"
                />
                <input
                  type="number"
                  min="0"
                  value={maxOdo}
                  onChange={(e) => setMaxOdo(e.target.value)}
                  placeholder="Max km (e.g. 750)"
                  className="h-[34px] rounded-lg bg-surface-container-lowest border border-input px-2.5 font-mono text-xs text-on-surface"
                />
                <input
                  type="number"
                  min="0"
                  value={minDays}
                  onChange={(e) => setMinDays(e.target.value)}
                  placeholder="Min days (e.g. 30)"
                  className="h-[34px] rounded-lg bg-surface-container-lowest border border-input px-2.5 font-mono text-xs text-on-surface"
                />
                <input
                  type="number"
                  min="0"
                  value={maxDays}
                  onChange={(e) => setMaxDays(e.target.value)}
                  placeholder="Max days (e.g. 45)"
                  className="h-[34px] rounded-lg bg-surface-container-lowest border border-input px-2.5 font-mono text-xs text-on-surface"
                />
                <input
                  type="text"
                  value={oilSpec}
                  onChange={(e) => setOilSpec(e.target.value)}
                  placeholder="Oil spec (e.g. 20W50)"
                  className="rounded-xl bg-surface-container-lowest border border-outline-variant/60 px-3 py-1.5 text-xs text-on-surface"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={manualRef}
                    onChange={(e) => setManualRef(e.target.value)}
                    placeholder="Manual Ref"
                    className="rounded-xl bg-surface-container-lowest border border-outline-variant/60 px-2.5 py-1.5 text-xs text-on-surface"
                  />
                  <input
                    type="text"
                    value={manualPage}
                    onChange={(e) => setManualPage(e.target.value)}
                    placeholder="Page #"
                    className="rounded-xl bg-surface-container-lowest border border-outline-variant/60 px-2.5 py-1.5 text-xs text-on-surface"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="self-end inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-surface-container-high text-on-surface border border-outline-variant/60 text-xs font-medium"
              >
                <Plus className="w-3.5 h-3.5 text-primary" />
                Add Step
              </button>
            </form>
          </>
        ) : (
          <div className="flex flex-col gap-3">
            <p className="text-xs text-on-surface-variant">
              Paste CSV lines or upload a text/CSV extract from your owner&apos;s manual. Format:{' '}
              <code className="font-mono text-primary">
                Service#, Title, Min-Max km, Min-Max days, purchase|previous_service, Notes, Page#
              </code>
            </p>
            <textarea
              rows={4}
              value={manualText}
              onChange={(e) => setManualText(e.target.value)}
              placeholder={'1, First Service, 500-750, 30-45, purchase, Engine oil & filter, Page 42\n2, Second Service, 3000-4000, 120-150, previous_service, Inspection & air filter, Page 43'}
              className="w-full rounded-xl bg-surface-container-lowest border border-outline-variant/60 p-3 font-mono text-xs text-on-surface"
            />
            <div className="flex items-center justify-between gap-2">
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-surface-container-high border border-outline-variant/50 text-xs cursor-pointer">
                <Upload className="w-3.5 h-3.5 text-primary" />
                Upload .txt / .csv
                <input type="file" accept=".txt,.csv" onChange={handleFileUpload} className="hidden" />
              </label>
              <button
                type="button"
                onClick={handleParseManual}
                className="px-3.5 py-1.5 rounded-xl bg-surface-container-highest text-on-surface text-xs font-medium"
              >
                Extract &amp; Preview
              </button>
            </div>

            {draftExtracted.length > 0 && (
              <div className="rounded-xl bg-surface-container-lowest border border-warning/40 p-3 flex flex-col gap-2">
                <span className="text-xs font-semibold text-warning">
                  Unverified Extracted Schedule — Review Before Confirming ({draftExtracted.length} items)
                </span>
                {draftExtracted.map((d) => (
                  <div key={d.id} className="text-xs text-on-surface-variant flex justify-between">
                    <span>
                      #{d.serviceNumber} {d.title} ({d.minOdometer}–{d.maxOdometer} km / {d.minDays}–{d.maxDays}d)
                    </span>
                    <span className="text-outline">{d.manualPage || ''}</span>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={handleConfirmImport}
                  className="self-end inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-primary-container text-on-primary text-xs font-semibold mt-1"
                >
                  <Check className="w-3.5 h-3.5" />
                  Confirm &amp; Apply Schedule
                </button>
              </div>
            )}
          </div>
        )}

        <footer className="flex items-center justify-end gap-2.5 pt-3 border-t border-outline-variant/40">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-surface-container-high text-on-surface border border-outline-variant/60 text-sm"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSaveAll}
            className="px-4 py-2 rounded-xl bg-primary-container text-on-primary text-sm font-semibold"
          >
            Save Schedule
          </button>
        </footer>
      </div>
    </ModalWrapper>
  );
};
