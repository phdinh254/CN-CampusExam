import { useEffect, useId, useRef, useState } from "react";
import { Link } from "react-router-dom";

import { BieuTuong, type TenBieuTuong } from "./BieuTuong";

type MucTaiKhoan = { to: string; nhan: string; icon: TenBieuTuong };

type MenuTaiKhoanProps = {
  hoTen: string;
  /** Nhãn ngắn hiện dưới họ tên trên nút (màn rộng): vai trò hoặc mã số thí sinh. */
  nhanNgan: string;
  /** Các dòng thông tin thêm dưới họ tên ở đầu menu, vd. { nhan: "Mã số thí sinh", giaTri: "110123007" }. */
  thongTin?: { nhan: string; giaTri: string; icon: TenBieuTuong }[];
  chuCai: string;
  muc: MucTaiKhoan[];
  onDangXuat: () => void;
};

/**
 * Cụm tài khoản trên header: avatar, họ tên và vai trò (màn rộng) cùng mũi tên; nhấn mở menu có "Họ tên: …", các dòng thông tin thêm,
 * các liên kết tài khoản và Đăng xuất. Đóng khi chọn một mục, bấm ra ngoài hoặc nhấn Escape.
 */
export function MenuTaiKhoan({ hoTen, nhanNgan, thongTin = [], chuCai, muc, onDangXuat }: MenuTaiKhoanProps) {
  const [mo, setMo] = useState(false);
  const vungRef = useRef<HTMLDivElement>(null);
  const nutRef = useRef<HTMLButtonElement>(null);
  const idMenu = useId();

  useEffect(() => {
    if (!mo) return undefined;
    const dong = (event: MouseEvent | KeyboardEvent) => {
      if (event instanceof KeyboardEvent) {
        if (event.key !== "Escape") return;
        setMo(false);
        nutRef.current?.focus();
        return;
      }
      if (!vungRef.current?.contains(event.target as Node)) setMo(false);
    };
    document.addEventListener("mousedown", dong);
    document.addEventListener("keydown", dong);
    return () => {
      document.removeEventListener("mousedown", dong);
      document.removeEventListener("keydown", dong);
    };
  }, [mo]);

  return (
    <div className="cand-user" ref={vungRef} onBlur={(event) => {
      if (!event.currentTarget.contains(event.relatedTarget)) setMo(false);
    }}>
      <button
        aria-controls={idMenu}
        aria-expanded={mo}
        className="cand-user-btn"
        onClick={() => setMo((x) => !x)}
        ref={nutRef}
        title={hoTen}
        type="button"
      >
        <span className="sr-only">Tài khoản </span>
        <span className="avatar">{chuCai}</span>
        <span className="cand-user-info">
          <strong>{hoTen}</strong>
          <small>{nhanNgan}</small>
        </span>
        <span aria-hidden="true" className="cand-caret"><BieuTuong name="chevron-down" size={14} /></span>
      </button>
      {mo && (
        <div className="cand-user-menu" id={idMenu}>
          <div className="cand-user-menu-head">
            <p><BieuTuong name="user" size={16} /><span>Họ tên: <strong>{hoTen}</strong></span></p>
            {thongTin.map((t) => <p key={t.nhan}><BieuTuong name={t.icon} size={16} /><span>{t.nhan}: <strong>{t.giaTri}</strong></span></p>)}
          </div>
          {muc.map((m) => (
            <Link key={m.to} onClick={() => setMo(false)} to={m.to}><BieuTuong name={m.icon} size={16} /> {m.nhan}</Link>
          ))}
          <button className="cand-user-menu-logout" onClick={onDangXuat} type="button">
            <BieuTuong name="logout" size={16} /> Đăng xuất
          </button>
        </div>
      )}
    </div>
  );
}
