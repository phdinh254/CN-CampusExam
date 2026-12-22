import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";

import { BieuTuong, type TenBieuTuong } from "./BieuTuong";
import { LogoCampusExam } from "./LogoCampusExam";
import "../styles/thanh-dieu-huong.css";

export type MucDieuHuong = { nhan: string; to: string; end?: boolean };
export type NhomDieuHuong = { nhan: string; muc: MucDieuHuong[]; tienTo?: string };
export type PhanTuDieuHuong = MucDieuHuong | NhomDieuHuong;

type ThanhDieuHuongProps = {
  nhanVung: string;
  trangChu: string;
  phanTu: PhanTuDieuHuong[];
  taiKhoan: ReactNode;
  kieu: "quan-tri" | "thi-sinh";
};

const bieuTuong: Record<string, TenBieuTuong> = {
  "quan-tri": "dashboard", "ket-qua-hoc-tap": "layers", "cau-hoi": "book",
  "ma-tran-de": "grid", "sinh-de": "sparkles", "de-thi": "file",
  "ky-thi": "calendar", "phan-cong-thi": "id-card", "theo-doi-thi": "monitor",
  "thi-sinh": "users", "bao-cao": "activity", "tham-gia": "calendar",
  "ket-qua": "book", "lich-su": "clock", "tai-khoan": "user",
};

function khongDau(s: string) {
  return s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replaceAll("đ", "d");
}

export function ThanhDieuHuong({ nhanVung, trangChu, phanTu, taiKhoan, kieu }: ThanhDieuHuongProps) {
  const { pathname } = useLocation();
  const drawer = useRef<HTMLDialogElement>(null);
  const tim = useRef<HTMLDialogElement>(null);
  const [tuKhoa, setTuKhoa] = useState("");
  const [gon, setGon] = useState(false);
  const quanTri = kieu === "quan-tri";
  const muc = phanTu.flatMap((p) => "muc" in p ? p.muc : [p]);
  const chon = muc.find((m) => pathname === m.to || (!m.end && pathname.startsWith(m.to + "/")))
    ?? (pathname.startsWith("/thi-sinh/thi/") ? muc.find((m) => m.to.endsWith("/tham-gia")) : undefined);
  const nhom = phanTu.find((p) => "muc" in p && chon && p.muc.includes(chon));
  const ten = chon?.nhan ?? "Đổi mật khẩu";
  const ketQua = muc.filter((m) => khongDau(m.nhan).includes(khongDau(tuKhoa.trim())));

  useEffect(() => {
    document.title = (pathname === "/doi-mat-khau" ? "Đổi mật khẩu" : ten) + " · CampusExam";
    drawer.current?.close();
    tim.current?.close();
    window.scrollTo(0, 0);
    return () => { document.title = "CampusExam"; };
  }, [pathname, ten]);

  useEffect(() => {
    function phimTat(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k" && !document.querySelector('dialog[open], [aria-modal="true"]')) {
        e.preventDefault();
        tim.current?.showModal();
      }
    }
    const rong = matchMedia("(min-width: 1101px)");
    const dong = () => drawer.current?.close();
    rong.addEventListener("change", dong);
    document.addEventListener("keydown", phimTat);
    return () => {
      rong.removeEventListener("change", dong);
      document.removeEventListener("keydown", phimTat);
    };
  }, []);

  function lienKet(m: MucDieuHuong) {
    const icon = m.to === "/thi-sinh" ? "home" : bieuTuong[m.to.split("/").pop()!] ?? "file";
    return (
      <Link key={m.to} to={m.to} title={m.nhan} aria-label={m.nhan} className="ce-link"
        aria-current={m === chon ? "page" : undefined}
        onClick={() => { drawer.current?.close(); tim.current?.close(); }}>
        <BieuTuong name={icon} size={18} /><span>{m.nhan}</span>
      </Link>
    );
  }

  const logo = <Link to={trangChu} onClick={() => drawer.current?.close()} className="ce-brand" aria-label="CampusExam">
    <LogoCampusExam size={34} /><strong>Campus<span>Exam</span></strong>
  </Link>;
  const menu = <nav aria-label={nhanVung}>
    {phanTu.map((p) => "muc" in p
      ? <div className="ce-group" key={p.nhan}><h2>{p.nhan}</h2>{p.muc.map(lienKet)}</div>
      : lienKet(p))}
  </nav>;

  return (
    <>
      <a className="ce-skip" href="#noi-dung">Đến nội dung chính</a>
      <aside aria-label={nhanVung} className={gon ? "ce-side compact" : "ce-side"}>{logo}{menu}</aside>
      <header className="ce-header">
        <button type="button" className="ce-tool ce-collapse" title={gon ? "Mở rộng menu" : "Thu gọn menu"}
          aria-expanded={!gon} onClick={() => setGon(!gon)}>
          <BieuTuong name={gon ? "chevron-right" : "chevron-left"} size={18} />
        </button>
        <button className="ce-tool ce-open" type="button" aria-label="Mở menu" aria-haspopup="dialog" onClick={() => drawer.current?.showModal()}>
          <BieuTuong name="menu" size={21} />
        </button>
        <div className="ce-trail">
          <span>{nhom?.nhan ?? (quanTri ? "Quản trị" : "Cổng thí sinh")}</span>
          <BieuTuong name="chevron-right" size={14} /><strong>{ten}</strong>
        </div>
        <button type="button" className="ce-find" aria-haspopup="dialog" aria-label="Tìm trang Ctrl K" aria-keyshortcuts="Control+k Meta+k" onClick={() => tim.current?.showModal()}>
          <BieuTuong name="search" size={17} /> <span>Tìm trang</span><kbd>Ctrl K</kbd>
        </button>
        {taiKhoan}
      </header>
      <dialog className="ce-drawer" ref={drawer} aria-label={nhanVung} onPointerDown={(e) => {
        if (e.clientX > e.currentTarget.getBoundingClientRect().right) e.currentTarget.close();
      }}>
        <div>{logo}<button className="ce-tool" type="button" aria-label="Đóng menu" onClick={() => drawer.current?.close()}><BieuTuong name="x" /></button></div>
        {menu}
      </dialog>
      <dialog className="ce-search" aria-label="Tìm trang" ref={tim} onClose={() => setTuKhoa("")}>
        <div>
          <BieuTuong name="search" />
          <input autoFocus type="search" aria-label="Tên trang" placeholder="Tìm trang…" value={tuKhoa}
            onChange={(e) => setTuKhoa(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") tim.current?.querySelector<HTMLAnchorElement>("a")?.click(); }} />
          <button className="ce-tool" type="button" aria-label="Đóng tìm kiếm" onClick={() => tim.current?.close()}><BieuTuong name="x" /></button>
        </div>
        {ketQua.map(lienKet)}
        {!ketQua.length && <p role="status">Không tìm thấy trang phù hợp.</p>}
      </dialog>
    </>
  );
}
