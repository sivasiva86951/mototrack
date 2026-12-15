import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { Button } from './button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from './dialog';

export interface ConfirmDialogProps {
  open: boolean;
  title?: string;
  description: string;
  confirmLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  open,
  title = 'Confirm Deletion',
  description,
  confirmLabel = 'Delete',
  onConfirm,
  onCancel,
}) => (
  <Dialog open={open} onOpenChange={(next) => !next && onCancel()}>
    <DialogContent className="max-w-sm">
      <DialogHeader>
        <div className="flex items-center gap-2">
          <span className="w-7 h-7 rounded-lg bg-error-container/40 text-error flex items-center justify-center shrink-0">
            <AlertTriangle className="w-4 h-4" />
          </span>
          <DialogTitle>{title}</DialogTitle>
        </div>
        <DialogDescription className="pt-1 text-xs">{description}</DialogDescription>
      </DialogHeader>
      <div className="flex items-center justify-end gap-2 px-4 py-3 bg-surface-container-lowest/60">
        <Button variant="outline" size="sm" onClick={onCancel}>
          Cancel
        </Button>
        <Button
          variant="destructive"
          size="sm"
          onClick={() => {
            onConfirm();
            onCancel();
          }}
        >
          {confirmLabel}
        </Button>
      </div>
    </DialogContent>
  </Dialog>
);
