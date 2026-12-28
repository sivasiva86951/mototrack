import React, { useMemo, useState } from 'react';
import { LayoutGrid, List, Pencil, Plus, Search, Trash2, Upload } from 'lucide-react';
import { ConfirmDialog } from '../components/ui/confirm-dialog';
import { Pagination, usePagination } from '../components/ui/pagination';
import { ShadcnSelect } from '../components/ui/select';
import { ModalWrapper } from '../components/QuickModals';
import { useActiveVehicle } from '../store/MotoTrackContext';
import type { AccessoryRecord } from '../types';
import { formatCurrency } from '../utils/calculations';
import { SmartCategoryThumbnail } from '../utils/categoryVisuals';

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

  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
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
  const pagination = usePagination(filtered, 8, `${catFilter}_${search}_${sortBy}`);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setImageUrl(reader.result);
    };
    reader.readAsDataURL(file);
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
      <div className="shrink-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <span className="font-label text-label-sm text-primary uppercase tracking-wider font-medium">
            Gear, Protection &amp; Mods · {formatCurrency(totalAcc, sym)} Total
          </span>
          <h1 className="font-headline text-headline-lg font-bold text-on-surface">
            Accessories &amp; Modifications
          </h1>
        </div>
        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary-container text-on-primary font-label text-label-sm font-semibold self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          Add Accessory
        </button>
      </div>

      {/* Compact Spend Summary Row */}
      <section className="shrink-0 grid grid-cols-3 gap-2 sm:gap-3">
        <article className="rounded-lg bg-card border border-border p-2.5 sm:p-3">
          <p className="font-label text-[10px] sm:text-label-sm text-on-surface-variant truncate">Total Spent</p>
          <h3 className="font-headline text-sm sm:text-headline-md font-bold text-primary tabular-nums mt-0.5">
            {formatCurrency(totalAcc, sym)}
          </h3>
          <p className="text-[10px] sm:text-body-sm text-outline truncate">
            {vehicleAccessories.length} items logged
          </p>
        </article>
        <article className="rounded-lg bg-card border border-border p-2.5 sm:p-3">
          <p className="font-label text-[10px] sm:text-label-sm text-on-surface-variant truncate">This Month</p>
          <h3 className="font-headline text-sm sm:text-headline-md font-bold text-on-surface tabular-nums mt-0.5">
            {formatCurrency(monthAccTotal, sym)}
          </h3>
          <p className="text-[10px] sm:text-body-sm text-outline truncate">{currentMonthStr}</p>
        </article>
        <article className="rounded-lg bg-card border border-border p-2.5 sm:p-3">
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
            <div className="flex sm:hidden items-center gap-0.5 p-0.5 rounded-lg bg-surface-container-lowest border border-border shrink-0">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                aria-label="Grid view"
                className={`p-1.5 rounded ${
                  viewMode === 'grid' ? 'bg-primary-container text-on-primary' : 'text-outline'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                aria-label="List view"
                className={`p-1.5 rounded ${
                  viewMode === 'list' ? 'bg-primary-container text-on-primary' : 'text-outline'
                }`}
              >
                <List className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        <div className="hidden sm:flex items-center gap-0.5 p-0.5 rounded-lg bg-surface-container-lowest border border-border shrink-0">
          <button
            type="button"
            onClick={() => setViewMode('grid')}
            aria-label="Grid view"
            className={`p-1.5 rounded ${
              viewMode === 'grid' ? 'bg-primary-container text-on-primary' : 'text-outline'
            }`}
          >
            <LayoutGrid className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setViewMode('list')}
            aria-label="List view"
            className={`p-1.5 rounded ${
              viewMode === 'list' ? 'bg-primary-container text-on-primary' : 'text-outline'
            }`}
          >
            <List className="w-4 h-4" />
          </button>
        </div>
      </section>

      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain pr-0.5">
      {filtered.length === 0 ? (
        <div className="rounded-lg bg-card border border-border p-8 text-center text-xs text-outline">
          No accessories or mods logged yet. Image uploads are optional—MotoTrack automatically
          displays a category illustration when no photo is attached.
        </div>
      ) : viewMode === 'grid' ? (
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3 items-stretch">
          {pagination.pageItems.map((i) => (
            <article
              key={i.id}
              className="h-full rounded-lg bg-card border border-border overflow-hidden flex flex-col justify-between"
            >
              <div>
                <div
                  className="relative cursor-pointer"
                  onClick={() => {
                    if (i.imageUrl) setPreviewImg({ src: i.imageUrl, title: i.name });
                  }}
                >
                  <SmartCategoryThumbnail
                    imageUrl={i.imageUrl}
                    categoryOrTitle={`${i.category || ''} ${i.name}`}
                    alt={i.name}
                    className="w-full h-28 sm:h-36"
                  />
                  <div className="absolute top-1.5 right-1.5 flex items-center gap-1">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        openEditModal(i);
                      }}
                      aria-label={`Edit ${i.name}`}
                      className="p-1.5 rounded-lg bg-surface-container-lowest/90 text-outline hover:text-primary shadow-sm"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setConfirmDelete({
                          label: `Delete "${i.name}"? This action will be recorded in the audit log.`,
                          onConfirm: () => deleteAccessory(i.id),
                        });
                      }}
                      aria-label={`Delete ${i.name}`}
                      className="p-1.5 rounded-lg bg-surface-container-lowest/90 text-outline hover:text-error shadow-sm"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <div className="p-2.5 sm:p-3 flex flex-col gap-0.5">
                  <span className="font-label text-[10px] sm:text-label-sm text-primary truncate">
                    {i.brand} · {i.warranty}
                  </span>
                  <h2 className="font-headline text-xs sm:text-title-md font-semibold text-on-surface line-clamp-2 leading-tight">
                    {i.name}
                  </h2>
                  <p className="text-[10px] sm:text-body-sm text-outline truncate">
                    {i.shop} · {i.date}
                  </p>
                  {i.notes && (
                    <p className="text-[10px] sm:text-xs text-on-surface-variant line-clamp-1 mt-0.5">
                      {i.notes}
                    </p>
                  )}
                </div>
              </div>
              <footer className="px-2.5 sm:px-3 py-1.5 border-t border-outline-variant/30 flex items-center justify-between gap-1">
                <span className="font-mono text-xs sm:text-mono-md font-semibold text-on-surface tabular-nums">
                  {formatCurrency(i.cost, sym)}
                </span>
                <span className="px-1.5 sm:px-2 py-0.5 rounded-full bg-surface-container-high text-secondary text-[10px] truncate max-w-[78px] sm:max-w-none">
                  {i.category || 'Gear'}
                </span>
              </footer>
            </article>
          ))}
        </section>
      ) : (
        <section className="rounded-lg bg-card border border-border divide-y divide-outline-variant/30">
          {pagination.pageItems.map((i) => (
            <div key={i.id} className="p-3.5 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <SmartCategoryThumbnail
                  imageUrl={i.imageUrl}
                  categoryOrTitle={`${i.category || ''} ${i.name}`}
                  alt={i.name}
                  className="w-11 h-11 rounded-xl shrink-0"
                  compact
                />
                <div className="min-w-0">
                  <h2 className="text-sm font-semibold text-on-surface truncate">{i.name}</h2>
                  <p className="text-xs text-outline">
                    {i.brand} · {i.warranty} · {i.date}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="font-mono text-sm font-semibold text-on-surface tabular-nums mr-1">
                  {formatCurrency(i.cost, sym)}
                </span>
                <button
                  type="button"
                  onClick={() => openEditModal(i)}
                  aria-label={`Edit ${i.name}`}
                  className="p-1.5 rounded-lg text-outline hover:text-primary"
                >
                  <Pencil className="w-4 h-4" />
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
                  className="p-1.5 rounded-lg text-outline hover:text-error"
                >
                  <Trash2 className="w-4 h-4" />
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
        pageSizeOptions={[8, 12, 24]}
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
