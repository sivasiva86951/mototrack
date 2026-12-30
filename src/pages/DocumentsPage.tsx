import React, { useMemo, useState } from 'react';
import { toast } from 'sonner';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  FileBadge,
  FileText,
  Pencil,
  Plus,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import { ConfirmDialog } from '../components/ui/confirm-dialog';
import { Pagination, usePagination } from '../components/ui/pagination';
import { ShadcnSelect } from '../components/ui/select';
import { ModalWrapper } from '../components/QuickModals';
import { useActiveVehicle } from '../store/MotoTrackContext';
import type { VaultDocument, VaultDocumentCategory } from '../types';
import { compressImageFile } from '../utils/imageUtils';
import { diffDaysBetweenIso } from '../utils/maintenanceEngine';

const DOC_CATEGORIES: VaultDocumentCategory[] = [
  'Registration Certificate (RC)',
  'Insurance (Own-Damage)',
  'Insurance (Third-Party)',
  'PUC Certificate',
  'Driving License',
  'Service Invoice',
  'Purchase Invoice',
  'Other',
];

type ExpiryState = 'active' | 'expiring_soon' | 'expired' | 'none';

function getExpiryState(expiryDate?: string): { state: ExpiryState; label: string; detail: string } {
  if (!expiryDate) return { state: 'none', label: 'Stored', detail: 'No expiry date' };
  const today = new Date().toISOString().slice(0, 10);
  const days = diffDaysBetweenIso(today, expiryDate);
  if (days === null) return { state: 'none', label: 'Stored', detail: expiryDate };
  if (days < 0) {
    return {
      state: 'expired',
      label: 'Expired',
      detail: `Expired ${Math.abs(days)}d ago (${expiryDate})`,
    };
  }
  if (days <= 30) {
    return {
      state: 'expiring_soon',
      label: 'Expiring soon',
      detail: `${days}d left (${expiryDate})`,
    };
  }
  return { state: 'active', label: 'Active', detail: `Valid until ${expiryDate}` };
}

export const DocumentsPage: React.FC = () => {
  const {
    activeVehicle,
    vehicleVaultDocuments,
    addVaultDocument,
    updateVaultDocument,
    deleteVaultDocument,
  } = useActiveVehicle();

  const [catFilter, setCatFilter] = useState<'all' | VaultDocumentCategory>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [previewDoc, setPreviewDoc] = useState<{ title: string; dataUrl: string; fileType: string } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<{ label: string; onConfirm: () => void } | null>(null);

  // Form state (no odometer field — not relevant to documents!)
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<VaultDocumentCategory>('Registration Certificate (RC)');
  const [documentNumber, setDocumentNumber] = useState('');
  const [provider, setProvider] = useState('');
  const [issueDate, setIssueDate] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [notes, setNotes] = useState('');
  const [fileDataUrl, setFileDataUrl] = useState('');
  const [fileName, setFileName] = useState('');
  const [fileType, setFileType] = useState('');

  // Auto-surface core compliance documents saved on the vehicle profile
  const complianceSummary = useMemo(() => {
    const rows: Array<{
      id: string;
      title: string;
      provider: string;
      docNum?: string;
      expiry?: string;
    }> = [
      {
        id: 'core_rc',
        title: 'Registration Certificate (RC)',
        provider: 'RTO Registration',
        docNum: activeVehicle.registration || undefined,
        expiry: activeVehicle.rcValidUntil || undefined,
      },
      {
        id: 'core_od',
        title: 'Own-Damage (OD) Insurance',
        provider: activeVehicle.odInsuranceProvider || activeVehicle.insuranceProvider || 'Not set',
        expiry: activeVehicle.odInsuranceExpiry || activeVehicle.insuranceExpiry || undefined,
      },
      {
        id: 'core_tp',
        title: 'Third-Party (TP) Insurance',
        provider: activeVehicle.tpInsuranceProvider || 'Not set',
        expiry: activeVehicle.tpInsuranceExpiry || undefined,
      },
    ];
    if (activeVehicle.fuelType !== 'Electric') {
      rows.push({
        id: 'core_puc',
        title: 'PUC Certificate',
        provider: 'Emission Compliance',
        expiry: activeVehicle.pucExpiry || undefined,
      });
    }
    return rows.map((r) => ({ ...r, status: getExpiryState(r.expiry) }));
  }, [activeVehicle]);

  const filtered = useMemo(() => {
    return vehicleVaultDocuments
      .filter((d) => catFilter === 'all' || d.category === catFilter)
      .sort((a, b) => (b.expiryDate || b.createdAt).localeCompare(a.expiryDate || a.createdAt));
  }, [vehicleVaultDocuments, catFilter]);
  const pagination = usePagination(filtered, 6, `${activeVehicle.id}_${catFilter}`);

  const activeCount = [...complianceSummary.map((c) => c.status), ...vehicleVaultDocuments.map((d) => getExpiryState(d.expiryDate))].filter((s) => s.state === 'active').length;
  const expiringCount = [...complianceSummary.map((c) => c.status), ...vehicleVaultDocuments.map((d) => getExpiryState(d.expiryDate))].filter((s) => s.state === 'expiring_soon').length;
  const expiredCount = [...complianceSummary.map((c) => c.status), ...vehicleVaultDocuments.map((d) => getExpiryState(d.expiryDate))].filter((s) => s.state === 'expired').length;

  const openAddModal = (presetCategory?: VaultDocumentCategory) => {
    setEditingId(null);
    setTitle(presetCategory || '');
    setCategory(presetCategory || 'Registration Certificate (RC)');
    setDocumentNumber('');
    setProvider('');
    setIssueDate('');
    setExpiryDate('');
    setNotes('');
    setFileDataUrl('');
    setFileName('');
    setFileType('');
    setModalOpen(true);
  };

  const openEditModal = (doc: VaultDocument) => {
    setEditingId(doc.id);
    setTitle(doc.title);
    setCategory(doc.category);
    setDocumentNumber(doc.documentNumber || '');
    setProvider(doc.provider || '');
    setIssueDate(doc.issueDate || '');
    setExpiryDate(doc.expiryDate || '');
    setNotes(doc.notes || '');
    setFileDataUrl(doc.fileDataUrl || '');
    setFileName(doc.fileName || '');
    setFileType(doc.fileType || '');
    setModalOpen(true);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 4 * 1024 * 1024 && !file.type.startsWith('image/')) {
      toast.error('Please upload a file smaller than 4 MB.');
      return;
    }
    try {
      if (file.type.startsWith('image/')) {
        const compressed = await compressImageFile(file, 1080, 0.78);
        setFileDataUrl(compressed);
        setFileName(file.name);
        setFileType('image/jpeg');
      } else {
        const reader = new FileReader();
        reader.onload = () => {
          if (typeof reader.result === 'string') {
            setFileDataUrl(reader.result);
            setFileName(file.name);
            setFileType(file.type || 'application/pdf');
          }
        };
        reader.readAsDataURL(file);
      }
    } catch {
      toast.error('Could not attach this file.');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      toast.error('Enter a document title.');
      return;
    }
    if (issueDate && expiryDate && expiryDate < issueDate) {
      toast.error('Expiry date cannot be earlier than issue date.');
      return;
    }
    const payload = {
      title: title.trim(),
      category,
      documentNumber: documentNumber.trim() || undefined,
      provider: provider.trim() || undefined,
      issueDate: issueDate || undefined,
      expiryDate: expiryDate || undefined,
      notes: notes.trim() || undefined,
      fileDataUrl: fileDataUrl || undefined,
      fileName: fileName || undefined,
      fileType: fileType || undefined,
    };
    if (editingId) {
      updateVaultDocument(editingId, payload);
      toast.success('Document updated');
    } else {
      addVaultDocument(payload);
      toast.success('Document saved securely');
    }
    setModalOpen(false);
  };

  const badgeStyle = (state: ExpiryState) => {
    if (state === 'active') return 'bg-success/15 text-success';
    if (state === 'expiring_soon') return 'bg-warning/15 text-warning';
    if (state === 'expired') return 'bg-error-container/40 text-error';
    return 'bg-surface-container-high text-on-surface-variant';
  };

  return (
    <>
      {/* Header */}
      <div className="shrink-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div>
          <span className="font-label text-label-sm text-primary uppercase tracking-wider font-medium">
            Private Vault · {activeVehicle.brand} {activeVehicle.model}
          </span>
          <h1 className="font-headline text-headline-lg font-bold text-on-surface">
            Vehicle Documents
          </h1>
        </div>
        <button
          type="button"
          onClick={() => openAddModal()}
          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-primary-container text-white text-xs font-semibold hover:opacity-90 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          Add Document
        </button>
      </div>

      {/* Expiry KPI Summary */}
      <section className="shrink-0 grid grid-cols-3 gap-2 sm:gap-3">
        <article className="mt-kpi-card mt-accent-top-success p-2.5 sm:p-3">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[10px] sm:text-xs font-medium text-muted-foreground">Active</span>
            <span className="mt-icon-chip mt-icon-chip-success">
              <CheckCircle2 className="w-3.5 h-3.5" />
            </span>
          </div>
          <p className="font-headline text-lg sm:text-xl font-bold text-success tabular-nums mt-1">
            {activeCount}
          </p>
        </article>
        <article className="mt-kpi-card mt-accent-top-warning p-2.5 sm:p-3">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[10px] sm:text-xs font-medium text-muted-foreground truncate">Expiring Soon</span>
            <span className="mt-icon-chip mt-icon-chip-warning">
              <AlertCircle className="w-3.5 h-3.5" />
            </span>
          </div>
          <p className="font-headline text-lg sm:text-xl font-bold text-warning tabular-nums mt-1">
            {expiringCount}
          </p>
        </article>
        <article className="mt-kpi-card mt-accent-top-error p-2.5 sm:p-3">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[10px] sm:text-xs font-medium text-muted-foreground">Expired</span>
            <span className="mt-icon-chip mt-icon-chip-danger">
              <ShieldCheck className="w-3.5 h-3.5" />
            </span>
          </div>
          <p className="font-headline text-lg sm:text-xl font-bold text-error tabular-nums mt-1">
            {expiredCount}
          </p>
        </article>
      </section>

      {/* Core Compliance Status Cards */}
      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain flex flex-col gap-2.5 pr-0.5">
      <section className="shrink-0 rounded-xl bg-card border border-border p-3 flex flex-col gap-2.5">
        <h2 className="text-sm font-semibold text-on-surface flex items-center gap-1.5">
          <FileBadge className="w-4 h-4 text-primary" />
          Core Compliance Status
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
          {complianceSummary.map((c) => (
            <div
              key={c.id}
              className={`mt-kpi-card p-2.5 flex flex-col justify-between gap-2 ${
                c.status.state === 'active'
                  ? 'mt-accent-top-success'
                  : c.status.state === 'expiring_soon'
                    ? 'mt-accent-top-warning'
                    : c.status.state === 'expired'
                      ? 'mt-accent-top-error'
                      : 'mt-accent-top-primary'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-on-surface truncate">{c.title}</p>
                  <p className="text-[10px] text-outline truncate">
                    {c.docNum || c.provider}
                  </p>
                </div>
                <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium shrink-0 ${badgeStyle(c.status.state)}`}>
                  {c.status.label}
                </span>
              </div>
              <p className="font-mono text-[10px] text-on-surface-variant truncate">
                {c.status.detail}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Uploaded Vault Documents */}
      <section className="flex flex-col gap-2.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-on-surface">
            Saved Documents &amp; Invoices ({filtered.length})
          </h2>
          <ShadcnSelect
            value={catFilter}
            onValueChange={(v) => setCatFilter(v as 'all' | VaultDocumentCategory)}
            options={[{ value: 'all', label: 'All Document Types' }, ...DOC_CATEGORIES]}
            className="w-full sm:w-56"
          />
        </div>

        {filtered.length === 0 ? (
          <div className="rounded-xl bg-card border border-border p-8 text-center flex flex-col items-center gap-2">
            <FileText className="w-8 h-8 text-outline" />
            <p className="text-xs font-medium text-on-surface">No documents uploaded yet</p>
            <p className="text-[11px] text-muted-foreground max-w-sm">
              Keep your RC, insurance policies, PUC, driving license, and service invoices safely organized in one private vault.
            </p>
            <button
              type="button"
              onClick={() => openAddModal()}
              className="mt-1 px-3.5 py-1.5 rounded-lg bg-primary-container text-white text-xs font-semibold"
            >
              Upload First Document
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {pagination.pageItems.map((doc) => {
              const exp = getExpiryState(doc.expiryDate);
              return (
                <article
                  key={doc.id}
                  className="rounded-xl bg-card border border-border p-3 flex flex-col justify-between gap-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="text-[10px] font-medium text-primary block truncate">
                        {doc.category}
                      </span>
                      <h3 className="text-sm font-semibold text-on-surface truncate">
                        {doc.title}
                      </h3>
                      {(doc.documentNumber || doc.provider) && (
                        <p className="font-mono text-[11px] text-outline truncate">
                          {[doc.provider, doc.documentNumber].filter(Boolean).join(' · ')}
                        </p>
                      )}
                    </div>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-medium shrink-0 ${badgeStyle(exp.state)}`}>
                      {exp.label}
                    </span>
                  </div>

                  <p className="text-[11px] text-on-surface-variant font-mono">{exp.detail}</p>
                  {doc.notes && (
                    <p className="text-[11px] text-muted-foreground line-clamp-2">{doc.notes}</p>
                  )}

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-border/70">
                    {doc.fileDataUrl ? (
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewDoc({
                            title: doc.title,
                            dataUrl: doc.fileDataUrl!,
                            fileType: doc.fileType || 'image/jpeg',
                          })
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-primary-container/15 text-primary text-[11px] font-medium"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        Preview
                      </button>
                    ) : (
                      <span className="text-[10px] text-outline">No file attached</span>
                    )}

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditModal(doc)}
                        aria-label={`Edit ${doc.title}`}
                        className="p-1.5 rounded-lg text-outline hover:text-primary hover:bg-primary/10"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmDelete({
                            label: `Remove "${doc.title}" from your document vault?`,
                            onConfirm: () => {
                              deleteVaultDocument(doc.id);
                              toast.success('Document removed');
                            },
                          })
                        }
                        aria-label={`Delete ${doc.title}`}
                        className="p-1.5 rounded-lg text-outline hover:text-error hover:bg-error-container/20"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
      </div>

      <Pagination
        page={pagination.page}
        pageSize={pagination.pageSize}
        totalItems={pagination.totalItems}
        totalPages={pagination.totalPages}
        startIndex={pagination.startIndex}
        endIndex={pagination.endIndex}
        pageSizeOptions={[6, 12, 24]}
        onPageChange={pagination.setPage}
        onPageSizeChange={pagination.setPageSize}
        itemLabel="documents"
        className="rounded-lg border border-border"
      />

      {modalOpen && (
        <ModalWrapper
          title={editingId ? 'Edit Document' : 'Add Vehicle Document'}
          subtitle="Stored privately in your account vault."
          onClose={() => setModalOpen(false)}
        >
          <form onSubmit={handleSubmit} className="flex flex-col">
            <div className="p-4 flex flex-col gap-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="flex flex-col gap-1">
                  <span className="text-xs text-on-surface-variant">Document Title *</span>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Bike Insurance 2026"
                    className="h-[36px] rounded-lg bg-surface-container-lowest border border-input px-3 text-xs text-on-surface"
                  />
                </label>
                <div className="flex flex-col gap-1">
                  <span className="text-xs text-on-surface-variant">Document Type</span>
                  <ShadcnSelect
                    value={category}
                    onValueChange={(v) => setCategory(v as VaultDocumentCategory)}
                    options={DOC_CATEGORIES}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="flex flex-col gap-1">
                  <span className="text-xs text-on-surface-variant">Policy / Doc Number</span>
                  <input
                    type="text"
                    value={documentNumber}
                    onChange={(e) => setDocumentNumber(e.target.value)}
                    placeholder="Optional"
                    className="h-[36px] rounded-lg bg-surface-container-lowest border border-input px-3 font-mono text-xs text-on-surface"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-xs text-on-surface-variant">Provider / Issuer</span>
                  <input
                    type="text"
                    value={provider}
                    onChange={(e) => setProvider(e.target.value)}
                    placeholder="e.g. HDFC Ergo / RTO"
                    className="h-[36px] rounded-lg bg-surface-container-lowest border border-input px-3 text-xs text-on-surface"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="flex flex-col gap-1">
                  <span className="text-xs text-on-surface-variant">Issue Date</span>
                  <input
                    type="date"
                    value={issueDate}
                    onChange={(e) => setIssueDate(e.target.value)}
                    className="h-[36px] rounded-lg bg-surface-container-lowest border border-input px-2.5 font-mono text-xs text-on-surface"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-xs text-on-surface-variant">Expiry Date</span>
                  <input
                    type="date"
                    value={expiryDate}
                    onChange={(e) => setExpiryDate(e.target.value)}
                    className="h-[36px] rounded-lg bg-surface-container-lowest border border-input px-2.5 font-mono text-xs text-on-surface"
                  />
                </label>
              </div>

              <label className="flex flex-col gap-1">
                <span className="text-xs text-on-surface-variant">Notes (Optional)</span>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Coverage notes or renewal reminder"
                  className="h-[36px] rounded-lg bg-surface-container-lowest border border-input px-3 text-xs text-on-surface"
                />
              </label>

              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1.5 h-[36px] px-3 rounded-lg bg-surface-container-high border border-border text-xs font-medium cursor-pointer hover:text-primary">
                  <Upload className="w-3.5 h-3.5 text-primary" />
                  {fileDataUrl ? 'Replace File' : 'Attach Photo or PDF'}
                  <input
                    type="file"
                    accept="image/*,application/pdf"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </label>
                {fileName && (
                  <span className="text-[11px] text-outline truncate max-w-[180px]">
                    {fileName}
                  </span>
                )}
                {fileDataUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      setFileDataUrl('');
                      setFileName('');
                      setFileType('');
                    }}
                    className="text-[11px] text-outline hover:text-error"
                  >
                    Remove
                  </button>
                )}
              </div>
            </div>
            <footer className="flex items-center justify-end gap-2 px-4 py-3 bg-surface-container border-t border-border">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="h-[36px] px-4 rounded-lg bg-surface-container-high border border-input text-xs text-on-surface"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="h-[36px] px-4 rounded-lg bg-primary-container text-white text-xs font-semibold"
              >
                {editingId ? 'Update Document' : 'Save Document'}
              </button>
            </footer>
          </form>
        </ModalWrapper>
      )}

      {previewDoc && (
        <ModalWrapper title={previewDoc.title} onClose={() => setPreviewDoc(null)}>
          <div className="p-3">
            {previewDoc.fileType.includes('pdf') ? (
              <iframe
                src={previewDoc.dataUrl}
                title={previewDoc.title}
                className="w-full h-[65vh] rounded-lg border border-border bg-white"
              />
            ) : (
              <img
                src={previewDoc.dataUrl}
                alt={previewDoc.title}
                className="w-full max-h-[70vh] object-contain rounded-lg"
              />
            )}
          </div>
        </ModalWrapper>
      )}

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        description={confirmDelete?.label || ''}
        onConfirm={() => confirmDelete?.onConfirm()}
        onCancel={() => setConfirmDelete(null)}
      />
    </>
  );
};
