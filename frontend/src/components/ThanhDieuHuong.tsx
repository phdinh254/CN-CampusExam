import { useCallback, useEffect, useId, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";

import { BieuTuong } from "./BieuTuong";
import { LogoCampusExam } from "./LogoCampusExam";
import "../styles/thanh-dieu-huong.css";

export type MucDieuHuong = { nhan: string; to: string; end?: boolean };
/** Nhóm có menu con. `tienTo`: đường dẫn gốc để nhóm vẫn sáng ở trang con không có mục riêng (vd. chi tiết kỳ thi). */
export type NhomDieuHuong = { nhan: string; muc: MucDieuHuong[]; tienTo?: string };
export type PhanTuDieuHuong = MucDieuHuong | NhomDieuHuong;

type ThanhDieuHuongProps = {
  /** Nhãn cho trình đọc màn hình, vd. "Điều hướng quản trị". */
  nhanVung: string;
  /** Đường dẫn khi bấm logo. */
  trangChu: string;
  phanTu: PhanTuDieuHuong[];
  /** Cụm tài khoản bên phải (MenuTaiKhoan). */
  taiKhoan: ReactNode;
  /** Ngưỡng chuyển sang menu thu gọn: quản trị nhiều mục nên thu gọn sớm hơn. */
  kieu: "quan-tri" | "thi-sinh";
};

/** Ngưỡng chuyển sang ngăn kéo: đo theo bề rộng logo + menu + tài khoản của từng vai trò. */
const NGUONG_THU_GON = { "quan-tri": "(max-width: 1099px)", "thi-sinh": "(max-width: 767px)" } as const;

function useKhopManHinh(truyVan: string) {
  const dangKy = useCallback((baoThayDoi: () => void) => {
    const mq = window.matchMedia(truyVan);
    mq.addEventListener("change", baoThayDoi);
    return () => mq.removeEventListener("change", baoThayDoi);
  }, [truyVan]);
  return useSyncExternalStore(dangKy, () => window.matchMedia(truyVan).matches);
}

const laNhom = (p: PhanTuDieuHuong): p is NhomDieuHuong => "muc" in p;
const khopDuongDan = (pathname: string, to: string) => pathname === to || pathname.startsWith(`${to}/`);

/**
 * Header một tầng: logo · menu chính · tài khoản. Màn rộng hiện menu ngang có menu con thả xuống;
 * màn hẹp gom menu vào ngăn kéo mở bằng nút hamburger. Menu con hiện khi rê chuột vào nhóm, bấm tên nhóm để ghim;
 * menu đóng khi chọn mục, đổi trang, bấm ra ngoài hoặc nhấn Escape.
 */
export function ThanhDieuHuong({ nhanVung, trangChu, phanTu, taiKhoan, kieu }: ThanhDieuHuongProps) {
  const { pathname } = useLocation();
  const idNganKeo = useId();
  const headerRef = useRef<HTMLElement>(null);
  // Nhóm ghim (bấm vào tên nhóm) ghi kèm đường dẫn lúc mở: sang trang khác thì tự coi như đã bỏ ghim, không cần effect đặt lại state.
  const [nhomGhim, setNhomGhim] = useState<{ nhan: string; tai: string } | null>(null);
  // Nhóm đang được rê chuột vào (chỉ chuột, không tính chạm trên màn cảm ứng).
  const [nhomRe, setNhomRe] = useState<string | null>(null);
  const [nganKeo, setNganKeo] = useState<string | null>(null);
  const thuGon = useKhopManHinh(NGUONG_THU_GON[kieu]);
  const nhomDangGhim = !thuGon && nhomGhim?.tai === pathname ? nhomGhim.nhan : null;
  // Rê chuột sang nhóm khác thì hiện nhóm đó; rời ra thì trở về nhóm đang ghim (nếu có).
  const nhomDangMo = (thuGon ? null : nhomRe) ?? nhomDangGhim;
  const nganKeoMo = thuGon && nganKeo === pathname;

  const dongHet = () => {
    setNhomGhim(null);
    setNhomRe(null);
    setNganKeo(null);
  };

  useEffect(() => {
    if (!nhomDangGhim && !nganKeoMo) return undefined;
    const dong = (event: MouseEvent | KeyboardEvent) => {
      if (event instanceof KeyboardEvent) {
        if (event.key === "Escape") {
          setNhomGhim(null);
          setNhomRe(null);
          setNganKeo(null);
        }
        return;
      }
      const dich = event.target as Element;
      // Nhóm ghim chỉ giữ khi bấm vào chính tên nhóm hoặc menu con của nó; ngăn kéo giữ khi bấm trong header.
      if (nhomDangGhim && dich.closest?.("[data-nhom]")?.getAttribute("data-nhom") !== nhomDangGhim) setNhomGhim(null);
      if (nganKeoMo && !headerRef.current?.contains(dich)) setNganKeo(null);
    };
    document.addEventListener("mousedown", dong);
    document.addEventListener("keydown", dong);
    return () => {
      document.removeEventListener("mousedown", dong);
      document.removeEventListener("keydown", dong);
    };
  }, [nhomDangGhim, nganKeoMo]);

  const lopHeader = ["ce-nav", `ce-nav--${kieu}`, thuGon ? "ce-nav--gon" : "", nganKeoMo ? "ce-nav--mo" : ""].filter(Boolean).join(" ");

  return (
    <header className={lopHeader} ref={headerRef}>
      <div className="ce-nav-inner">
        <Link aria-label="CampusExam — về trang chủ" className="ce-nav-brand" onClick={dongHet} to={trangChu}>
          <LogoCampusExam className="ce-nav-logo" nen="toi" size={34} />
          <strong>Campus<em>Exam</em></strong>
        </Link>

        <nav aria-label={nhanVung} className="ce-nav-menu" id={idNganKeo}>
          <ul>
            {phanTu.map((p) => {
              if (!laNhom(p)) {
                return (
                  <li className="ce-nav-item" key={p.to}>
                    <NavLink className="ce-nav-link" end={p.end} onClick={dongHet} to={p.to}>
                      <span className="ce-nav-label" data-label={p.nhan}>{p.nhan}</span>
                    </NavLink>
                  </li>
                );
              }
              const mo = nhomDangMo === p.nhan;
              const ghim = nhomDangGhim === p.nhan;
              const dangChon = p.tienTo ? khopDuongDan(pathname, p.tienTo) : p.muc.some((m) => khopDuongDan(pathname, m.to));
              const idMenuCon = `${idNganKeo}-${p.muc[0].to.split("/").pop()}`;
              return (
                // Menu con nằm trong <li> và chồng lên mép dưới nút, nên rê từ tên nhóm xuống menu con không rời khỏi vùng này.
                <li
                  className={mo ? "ce-nav-item ce-nav-group is-open" : "ce-nav-item ce-nav-group"}
                  data-nhom={p.nhan}
                  key={p.nhan}
                  onPointerEnter={(e) => { if (e.pointerType === "mouse") setNhomRe(p.nhan); }}
                  onPointerLeave={(e) => { if (e.pointerType === "mouse") setNhomRe((cu) => (cu === p.nhan ? null : cu)); }}
                >
                  <button
                    aria-controls={idMenuCon}
                    aria-expanded={mo}
                    className={dangChon ? "ce-nav-link active" : "ce-nav-link"}
                    // Bấm lần đầu: ghim; bấm lại: bỏ ghim, menu vẫn hiện nếu chuột còn rê trên nhóm.
                    onClick={() => setNhomGhim(ghim ? null : { nhan: p.nhan, tai: pathname })}
                    type="button"
                  >
                    <span className="ce-nav-label" data-label={p.nhan}>{p.nhan}</span>
                    <BieuTuong className="ce-nav-chevron" name="chevron-down" size={14} />
                  </button>
                  {/* Tên nhóm chỉ hiện làm tiêu đề trong ngăn kéo trên màn hẹp; menu thả xuống trên desktop chỉ có các mục con. */}
                  <div className="ce-nav-dropdown" id={idMenuCon}>
                    <span aria-hidden="true" className="ce-nav-group-title">{p.nhan}</span>
                    {p.muc.map((m) => <NavLink end={m.end} key={m.to} onClick={dongHet} to={m.to}>{m.nhan}</NavLink>)}
                  </div>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="ce-nav-actions">
          {taiKhoan}
          <button
            aria-controls={idNganKeo}
            aria-expanded={nganKeoMo}
            aria-label={nganKeoMo ? "Đóng menu" : "Mở menu"}
            className="ce-nav-toggle"
            onClick={() => setNganKeo(nganKeoMo ? null : pathname)}
            type="button"
          >
            <BieuTuong name={nganKeoMo ? "x" : "menu"} size={20} />
          </button>
        </div>
      </div>
      {nganKeoMo && <div aria-hidden="true" className="ce-nav-backdrop" onClick={dongHet} />}
    </header>
  );
}
