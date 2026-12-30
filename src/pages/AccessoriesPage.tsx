import React, { useMemo, useState } from 'react';
import { Pencil, Plus, Search, Trash2, Upload } from 'lucide-react';
import { ConfirmDialog } from '../components/ui/confirm-dialog';
import { Pagination, usePagination } from '../components/ui/pagination';
import { ShadcnSelect } from '../components/ui/select';
import { ModalWrapper } from '../components/QuickModals';
import { useActiveVehicle } from '../store/MotoTrackContext';
import type { AccessoryRecord } from '../types';
import { formatCurrency } from '../utils/calculations';
import { SmartCategoryThumbnail } from '../utils/categoryVisuals';
import { compressImageFile } from '../utils/imageUtils';

const ACCESSORY_CATEGORIES = [
  'Helmet',
  'Riding Jacket',
  'Riding Gloves',
  'Crash Guard',
  'Mobile Holder',
  'GPS Tracker',
  'Action Camera',
  'Tyres',
  'Battery',
  'PPF & Protection',
  'Other Accessories',
];

export const AccessoriesPage: React.FC = () => {
  const { currentUser, vehicleAccessories, addAccessory, updateAccessory, deleteAccessory } =
    useActiveVehicle();
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<{ label: string; onConfirm: () => void } | null>(null);
  const [previewImg, setPreviewImg] = useState<{ src: string; title: string } | null>(null);

  const [catFilter, setCatFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'date-desc' | 'cost-desc' | 'cost-asc'>('date-desc');

  // Form state (image is completely optional)
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Helmet');
  const [brand, setBrand] = useState('');
  const [cost, setCost] = useState('');
  const [shop, setShop] = useState('');
  const [warranty, setWarranty] = useState('1');
  const [notes, setNotes] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));

  const sym = currentUser.currencySymbol;
  const totalAcc = vehicleAccessories.reduce((s, a) => s + a.cost, 0);
  const currentMonthStr = new Date().toISOString().slice(0, 7);
  const monthAccTotal = vehicleAccessories
    .filter((a) => a.date.startsWith(currentMonthStr))
    .reduce((s, a) => s + a.cost, 0);
  const avgAccCost = vehicleAccessories.length > 0 ? totalAcc / vehicleAccessories.length : 0;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = vehicleAccessories.filter((a) => {
      const cat = a.category || a.name;
      const matchesCat = catFilter === 'all' || cat.toLowerCase().includes(catFilter.toLowerCase());
      const matchesQ =
        !q ||
        a.name.toLowerCase().includes(q) ||
        a.brand.toLowerCase().includes(q) ||
        (a.notes || '').toLowerCase().includes(q);
      return matchesCat && matchesQ;
    });
    if (sortBy === 'cost-desc') list.sort((a, b) => b.cost - a.cost);
    else if (sortBy === 'cost-asc') list.sort((a, b) => a.cost - b.cost);
    else list.sort((a, b) => b.date.localeCompare(a.date));
    return list;
  }, [vehicleAccessories, catFilter, search, sortBy]);
  const pagination = usePagination(filtered, 10, `${catFilter}_${search}_${sortBy}`);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !file.type.startsWith('image/')) return;
    const compressed = await compressImageFile(file);
    setImageUrl(compressed);
  };

  const openAddModal = () => {
    setEditingId(null);
    setName('');
    setCategory('Helmet');
    setBrand('');
    setCost('');
    setShop('');
    setWarranty('1');
    setNotes('');
    setImageUrl('');
    setDate(new Date().toISOString().slice(0, 10));
    setModalOpen(true);
  };

  const openEditModal = (item: AccessoryRecord) => {
    setEditingId(item.id);
    setName(item.name);
    setCategory(item.category || 'Other Accessories');
    setBrand(item.brand || '');
    setCost(String(item.cost));
    setShop(item.shop || '');
    setWarranty((item.warranty || '').replace(/[^0-9.]/g, ''));
    setNotes(item.notes || '');
    setImageUrl(item.imageUrl || '');
    setDate(item.date || new Date().toISOString().slice(0, 10));
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !cost) return;
    const warrantyNum = Number(warranty);
    const formattedWarranty =
      !warranty.trim() || Number.isNaN(warrantyNum) || warrantyNum <= 0
        ? 'No warranty'
        : warrantyNum === 1
          ? '1 year'
          : `${warrantyNum} years`;
    const payload = {
      name: name.trim(),
      category,
      brand: brand.trim() || 'Generic',
      cost: Number(cost),
      date,
      shop: shop.trim() || 'Store',
      warranty: formattedWarranty,
      notes: notes.trim() || undefined,
      imageUrl: imageUrl || undefined,
    };
    if (editingId) {
      updateAccessory(editingId, payload);
    } else {
      addAccessory(payload);
    }
    setEditingId(null);
    setName('');
    setBrand('');
    setCost('');
    setShop('');
    setNotes('');
    setImageUrl('');
    setModalOpen(false);
  };

  return (
    <>
      <div className="shrink-0 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <span className="hidden sm:block font-label text-label-sm text-primary uppercase tracking-wider font-medium">
            Gear, Protection &amp; Mods · {formatCurrency(totalAcc, sym)} Total
          </span>
          <h1 className="font-headline text-headline-lg font-bold text-on-surface truncate">
            Accessories &amp; Modifications
          </h1>
        </div>
        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center gap-1.5 px-3 sm:px-4 h-[34px] sm:h-[36px] rounded-lg sm:rounded-xl bg-primary-container text-white font-label text-xs sm:text-label-sm font-semibold shrink-0 hover:opacity-90"
        >
          <Plus className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          <span className="sm:hidden">Add</span>
          <span className="hidden sm:inline">Add Accessory</span>
        </button>
      </div>

      {/* Compact Spend Summary Row */}
      <section className="shrink-0 grid grid-cols-3 gap-2 sm:gap-3">
        <article className="mt-kpi-card mt-kpi-featured p-2.5 sm:p-3">
          <p className="font-label text-[10px] sm:text-label-sm text-on-surface-variant truncate">Total Spent</p>
          <h3 className="font-headline text-sm sm:text-headline-md font-bold text-primary tabular-nums mt-0.5">
            {formatCurrency(totalAcc, sym)}
          </h3>
          <p className="text-[10px] sm:text-body-sm text-outline truncate">
            {vehicleAccessories.length} items logged
          </p>
        </article>
        <article className="mt-kpi-card p-2.5 sm:p-3">
          <p className="font-label text-[10px] sm:text-label-sm text-on-surface-variant truncate">This Month</p>
          <h3 className="font-headline text-sm sm:text-headline-md font-bold text-on-surface tabular-nums mt-0.5">
            {formatCurrency(monthAccTotal, sym)}
          </h3>
          <p className="text-[10px] sm:text-body-sm text-outline truncate">{currentMonthStr}</p>
        </article>
        <article className="mt-kpi-card p-2.5 sm:p-3">
          <p className="font-label text-[10px] sm:text-label-sm text-on-surface-variant truncate">Avg per Item</p>
          <h3 className="font-headline text-sm sm:text-headline-md font-bold text-secondary tabular-nums mt-0.5">
            {formatCurrency(avgAccCost, sym)}
          </h3>
          <p className="text-[10px] sm:text-body-sm text-outline truncate">All gear &amp; mods</p>
        </article>
      </section>

      {/* Filter, Search & View Mode Bar */}
      <section className="shrink-0 rounded-lg bg-card border border-border p-2.5 sm:p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 flex-1 min-w-0">
          <div className="relative flex items-center w-full sm:w-48">
            <Search className="w-3.5 h-3.5 text-outline absolute left-2.5 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search gear..."
              className="w-full rounded-lg bg-surface-container-lowest border border-input pl-8 pr-2.5 py-1.5 text-xs text-on-surface"
            />
          </div>
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <ShadcnSelect
              value={catFilter}
              onValueChange={setCatFilter}
              options={[{ value: 'all', label: 'All Categories' }, ...ACCESSORY_CATEGORIES]}
              className="flex-1 sm:w-36"
            />
            <ShadcnSelect
              value={sortBy}
              onValueChange={(v) => setSortBy(v as 'date-desc' | 'cost-desc' | 'cost-asc')}
              options={[
                { value: 'date-desc', label: 'Newest First' },
                { value: 'cost-desc', label: 'Highest Amount' },
                { value: 'cost-asc', label: 'Lowest Amount' },
              ]}
              className="flex-1 sm:w-32"
            />
          </div>
        </div>

        <span className="hidden sm:inline font-mono text-[11px] text-outline whitespace-nowrap shrink-0">
          {filtered.length} {filtered.length === 1 ? 'Item' : 'Items'}
        </span>
      </section>

      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain pr-0.5">
      {filtered.length === 0 ? (
        <div className="rounded-lg bg-card border border-border p-8 text-center text-xs text-outline">
          No accessories or mods logged yet. Image uploads are optional—MotoTrack automatically
          displays a category illustration when no photo is attached.
        </div>
      ) : (
        <section className="rounded-lg bg-card border border-border divide-y divide-outline-variant/30">
          {pagination.pageItems.map((i) => (
            <div
              key={i.id}
              className="px-3 py-2.5 flex items-center justify-between gap-3 hover:bg-surface-container-high/40 transition-colors"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                {i.imageUrl ? (
                  <button
                    type="button"
                    onClick={() => setPreviewImg({ src: i.imageUrl!, title: i.name })}
                    aria-label={`Preview ${i.name} photo`}
                    className="shrink-0 cursor-pointer"
                  >
                    <SmartCategoryThumbnail
                      imageUrl={i.imageUrl}
                      categoryOrTitle={`${i.category || ''} ${i.name}`}
                      alt={i.name}
                      className="w-10 h-10 rounded-lg shrink-0"
                      compact
                    />
                  </button>
                ) : (
                  <div className="shrink-0">
                    <SmartCategoryThumbnail
                      imageUrl={i.imageUrl}
                      categoryOrTitle={`${i.category || ''} ${i.name}`}
                      alt={i.name}
                      className="w-10 h-10 rounded-lg shrink-0"
                      compact
                    />
                  </div>
                )}
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <h2 className="font-headline text-xs sm:text-sm font-semibold text-on-surface truncate">
                      {i.name}
                    </h2>
                    <span className="hidden sm:inline-flex px-1.5 py-0.5 rounded-full bg-surface-container-high text-secondary text-[10px] shrink-0">
                      {i.category || 'Gear'}
                    </span>
                  </div>
                  <p className="text-[11px] text-outline truncate">
                    {i.brand} · {i.warranty} · {i.shop} · {i.date}
                  </p>
                  {i.notes && (
                    <p className="text-[11px] text-on-surface-variant truncate mt-0.5">
                      {i.notes}
                    </p>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="font-mono text-xs sm:text-sm font-semibold text-on-surface tabular-nums mr-1">
                  {formatCurrency(i.cost, sym)}
                </span>
                <button
                  type="button"
                  onClick={() => openEditModal(i)}
                  aria-label={`Edit ${i.name}`}
                  className="p-1.5 rounded-lg text-outline hover:text-primary hover:bg-primary/10"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmDelete({
                      label: `Delete "${i.name}"? This action will be recorded in the audit log.`,
                      onConfirm: () => deleteAccessory(i.id),
                    });
                  }}
                  aria-label={`Delete ${i.name}`}
                  className="p-1.5 rounded-lg text-outline hover:text-error hover:bg-error-container/20"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </section>
      )}
      </div>

      <Pagination
        page={pagination.page}
        pageSize={pagination.pageSize}
        totalItems={pagination.totalItems}
        totalPages={pagination.totalPages}
        startIndex={pagination.startIndex}
        endIndex={pagination.endIndex}
        pageSizeOptions={[10, 20, 50]}
        onPageChange={pagination.setPage}
        onPageSizeChange={pagination.setPageSize}
        itemLabel="items"
        className="rounded-lg border border-border"
      />

      {modalOpen && (
        <ModalWrapper
          title={editingId ? 'Edit Accessory / Mod' : 'Add Accessory / Mod'}
          subtitle="Image upload is optional—category artwork appears automatically."
          onClose={() => {
            setModalOpen(false);
            setEditingId(null);
          }}
        >
          <form onSubmit={handleSubmit} className="flex flex-col">
            <div className="p-3 flex flex-col gap-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="flex flex-col gap-1">
                  <span className="text-xs text-on-surface-variant">Product Name *</span>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Korda Evo / Bobo Holder"
                    className="w-full rounded-xl bg-surface-container-lowest border border-input px-3 py-2 text-sm text-on-surface"
                  />
                </label>
                <div className="flex flex-col gap-1">
                  <span className="text-xs text-on-surface-variant">Category</span>
                  <ShadcnSelect
                    value={category}
                    onValueChange={setCategory}
                    options={ACCESSORY_CATEGORIES}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="flex flex-col gap-1">
                  <span className="text-xs text-on-surface-variant">Brand</span>
                  <input
                    type="text"
                    value={brand}
                    onChange={(e) => setBrand(e.target.value)}
                    placeholder="e.g. Axor / Rynox"
                    className="w-full rounded-xl bg-surface-container-lowest border border-input px-3 py-2 text-sm text-on-surface"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-xs text-on-surface-variant">Cost ({sym}) *</span>
                  <input
                    type="number"
                    required
                    min="1"
                    value={cost}
                    onChange={(e) => setCost(e.target.value)}
                    placeholder="1899"
                    className="w-full rounded-xl bg-surface-container-lowest border border-input px-3 py-2 font-mono text-sm text-on-surface"
                  />
                </label>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <label className="flex flex-col gap-1">
                  <span className="text-xs text-on-surface-variant">Shop</span>
                  <input
                    type="text"
                    value={shop}
                    onChange={(e) => setShop(e.target.value)}
                    placeholder="Store"
                    className="w-full rounded-xl bg-surface-container-lowest border border-input px-3 py-2 text-xs text-on-surface"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-xs text-on-surface-variant">Warranty (in yr)</span>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    placeholder="e.g. 1"
                    value={warranty}
                    onChange={(e) => setWarranty(e.target.value)}
                    className="w-full rounded-xl bg-surface-container-lowest border border-input px-3 py-2 font-mono text-xs text-on-surface"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-xs text-on-surface-variant">Date</span>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full rounded-xl bg-surface-container-lowest border border-input px-3 py-2 font-mono text-xs text-on-surface"
                  />
                </label>
              </div>

              <label className="flex flex-col gap-1">
                <span className="text-xs text-on-surface-variant">Notes (Optional)</span>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Size, fitment, or invoice ref"
                  className="w-full rounded-xl bg-surface-container-lowest border border-input px-3 py-2 text-xs text-on-surface"
                />
              </label>

              <div className="flex items-center gap-3">
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-surface-container-lowest border border-outline-variant/50 text-xs cursor-pointer">
                  <Upload className="w-3.5 h-3.5 text-primary" />
                  {imageUrl ? 'Replace Photo' : 'Upload Photo (Optional)'}
                  <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
                </label>
                {imageUrl && (
                  <button
                    type="button"
                    onClick={() => setImageUrl('')}
                    className="text-xs text-outline hover:text-error"
                  >
                    Remove Photo
                  </button>
                )}
              </div>
            </div>
            <footer className="flex items-center justify-end gap-2.5 px-5 py-2 bg-surface-container border-t border-border">
              <button
                type="button"
                onClick={() => {
                  setModalOpen(false);
                  setEditingId(null);
                }}
                className="px-4 py-2 rounded-xl bg-surface-container-high text-on-surface border border-input text-sm"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-primary-container text-on-primary text-sm font-semibold"
              >
                {editingId ? 'Update Item' : 'Save Item'}
              </button>
            </footer>
          </form>
        </ModalWrapper>
      )}

      {previewImg && (
        <ModalWrapper title={previewImg.title} onClose={() => setPreviewImg(null)}>
          <div className="p-4">
            <img src={previewImg.src} alt={previewImg.title} className="w-full rounded-xl object-contain max-h-[70vh]" />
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
