import { tieuDiemHopThoai } from "./tieuDiemHopThoai";
import { useEffect, type ReactNode } from "react";

import { BieuTuong } from "./BieuTuong";

type ConfirmDialogProps = {
  title: string;
  children: ReactNode;
  confirmLabel: string;
  /** Nút xác nhận màu đỏ cho thao tác không hoàn tác được. */
  danger?: boolean;
  busy?: boolean;
  error?: string | null;
  onConfirm: () => void;
  onCancel: () => void;
};

export function HopThoaiXacNhan({ title, children, confirmLabel, danger, busy, error, onConfirm, onCancel }: ConfirmDialogProps) {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) onCancel();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [busy, onCancel]);

  return (
    <div className="dialog-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onCancel(); }}>
      <section aria-labelledby="confirm-dialog-title" aria-modal="true" ref={tieuDiemHopThoai} className="form-dialog confirm-dialog" role="alertdialog">
        <header>
          <div>
            <span className={`dialog-icon${danger ? " danger" : ""}`}><BieuTuong name={danger ? "alert-triangle" : "info"} size={20} /></span>
            <h3 id="confirm-dialog-title">{title}</h3>
          </div>
          <button aria-label="Đóng" className="dialog-close" disabled={busy} onClick={onCancel} type="button"><BieuTuong name="x" size={19} /></button>
        </header>
        <div className="dialog-body">
          {error && <div className="form-alert" role="alert"><BieuTuong name="alert" size={16} /><span>{error}</span></div>}
          <div className="confirm-message">{children}</div>
        </div>
        <footer>
          <button data-focus="" className="button button-secondary" disabled={busy} onClick={onCancel} type="button">Hủy</button>
          <button aria-busy={busy} className={`button ${danger ? "button-danger" : "button-primary"}`} disabled={busy} onClick={onConfirm} type="button">
            {busy ? "Đang xử lý…" : confirmLabel}
          </button>
        </footer>
      </section>
    </div>
  );
}
