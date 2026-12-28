import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react';

export interface PaginationState<T> {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  startIndex: number;
  endIndex: number;
  pageItems: T[];
  setPage: (next: number) => void;
  setPageSize: (next: number) => void;
}

/**
 * Reusable client-side pagination hook for grids, lists, and tables.
 * Automatically resets to page 1 when `resetKey` changes and clamps out-of-range pages.
 */
export function usePagination<T>(
  items: T[],
  defaultPageSize = 10,
  resetKey = ''
): PaginationState<T> {
  const [state, setState] = useState({ key: resetKey, page: 1 });
  const [pageSize, setPageSizeRaw] = useState(defaultPageSize);

  const activePage = state.key === resetKey ? state.page : 1;
  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(Math.max(1, activePage), totalPages);

  const startOffset = (safePage - 1) * pageSize;
  const endOffset = Math.min(startOffset + pageSize, totalItems);

  const pageItems = useMemo(
    () => items.slice(startOffset, endOffset),
    [items, startOffset, endOffset]
  );

  const setPage = (next: number) => {
    const clamped = Math.min(Math.max(1, next), totalPages);
    setState({ key: resetKey, page: clamped });
  };

  const setPageSize = (nextSize: number) => {
    setPageSizeRaw(nextSize);
    setState({ key: resetKey, page: 1 });
  };

  return {
    page: safePage,
    pageSize,
    totalItems,
    totalPages,
    startIndex: totalItems === 0 ? 0 : startOffset + 1,
    endIndex: endOffset,
    pageItems,
    setPage,
    setPageSize,
  };
}

interface PaginationProps {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  startIndex: number;
  endIndex: number;
  pageSizeOptions?: number[];
  onPageChange: (page: number) => void;
  onPageSizeChange?: (size: number) => void;
  itemLabel?: string;
  className?: string;
}

export const Pagination: React.FC<PaginationProps> = ({
  page,
  pageSize,
  totalItems,
  totalPages,
  startIndex,
  endIndex,
  pageSizeOptions = [10, 20, 50],
  onPageChange,
  onPageSizeChange,
  itemLabel,
  className = '',
}) => {
  const pageNumbers = useMemo(() => {
    const maxButtons = 5;
    if (totalPages <= maxButtons) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    const half = Math.floor(maxButtons / 2);
    let start = Math.max(1, page - half);
    const end = Math.min(totalPages, start + maxButtons - 1);
    start = Math.max(1, end - maxButtons + 1);
    return Array.from({ length: end - start + 1 }, (_, i) => start + i);
  }, [page, totalPages]);

  const rangeText =
    totalItems === 0
      ? 'Showing 0 of 0'
      : startIndex === endIndex
        ? `Showing ${startIndex} of ${totalItems}`
        : `Showing ${startIndex}–${endIndex} of ${totalItems}`;

  return (
    <div className={`mt-pagination-bar ${className}`} role="navigation" aria-label="Pagination">
      <div className="flex items-center gap-2 min-w-0">
        <span className="font-medium text-on-surface tabular-nums whitespace-nowrap">
          {rangeText}
          {itemLabel ? ` ${itemLabel}` : ''}
        </span>
        <span className="hidden sm:inline text-outline tabular-nums whitespace-nowrap">
          · Page {page} of {totalPages}
        </span>
      </div>

      <div className="flex items-center gap-1.5 ml-auto">
        {onPageSizeChange && (
          <label className="hidden sm:inline-flex items-center gap-1.5 text-[11px] text-outline mr-1">
            <span>Rows</span>
            <select
              value={pageSize}
              onChange={(e) => onPageSizeChange(Number(e.target.value))}
              aria-label="Rows per page"
              className="mt-page-select"
            >
              {pageSizeOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </label>
        )}

        <button
          type="button"
          onClick={() => onPageChange(1)}
          disabled={page <= 1}
          aria-label="First page"
          className="mt-pagination-btn hidden sm:inline-flex"
        >
          <ChevronsLeft className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 1}
          aria-label="Previous page"
          className="mt-pagination-btn"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
        </button>

        <div className="hidden md:flex items-center gap-1">
          {pageNumbers.map((num) => (
            <button
              key={num}
              type="button"
              data-active={num === page}
              onClick={() => onPageChange(num)}
              aria-current={num === page ? 'page' : undefined}
              className="mt-pagination-btn"
            >
              {num}
            </button>
          ))}
        </div>

        <span className="md:hidden text-[11px] font-medium text-on-surface tabular-nums px-1 whitespace-nowrap">
          {page} / {totalPages}
        </span>

        <button
          type="button"
          onClick={() => onPageChange(page + 1)}
          disabled={page >= totalPages}
          aria-label="Next page"
          className="mt-pagination-btn"
        >
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => onPageChange(totalPages)}
          disabled={page >= totalPages}
          aria-label="Last page"
          className="mt-pagination-btn hidden sm:inline-flex"
        >
          <ChevronsRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
