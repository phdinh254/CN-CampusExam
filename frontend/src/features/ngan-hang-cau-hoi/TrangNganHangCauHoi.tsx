import { tieuDiemHopThoai } from "../../components/tieuDiemHopThoai";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";

import { HopThoaiXacNhan } from "../../components/HopThoaiXacNhan";
import { BieuTuong } from "../../components/BieuTuong";
import { LoiApiHttp } from "../../services/khachHttp";
import type { CauHoiChiTiet, CauHoiTomTat, KqhtDto, MaMucDo, TrangDuLieu, TrangThaiSuDung } from "../../types/api";
import { kqhtApi } from "../ket-qua-hoc-tap/api";
import { cauHoiApi } from "./api";
import { HinhCauHoi } from "./HinhCauHoi";
import { TEN_VI_TRI } from "./hienThiNhap";
import {
  DAP_AN,
  GIOI_HAN,
  MUC_DO,
  dinhDangNgay,
  formTuChiTiet,
  kiemTraForm,
  loiTuServer,
  noiDungGui,
  phuongAnKey,
  taoFormTrong,
  yeuCauTao,
  type LoiBieuMauCauHoi,
  type TrangThaiBieuMauCauHoi,
} from "./bieuMauCauHoi";
import {
  LOAI_ANH,
  VI_TRI_CUA_O,
  chenTaiConTro,
  chuanBiGui,
  goKyHieu,
  kyHieuMoi,
  kyHieuTrongChu,
  loiTepAnh,
  soAnhMoiDangDung,
  type HinhMoiTam,
  type KhoaO,
} from "./hinhBieuMau";

const KICH_THUOC_TRANG = 20;

const statusLabels: Record<TrangThaiSuDung, string> = { dang_su_dung: "Đang dùng", ngung_su_dung: "Ngừng dùng" };
const levelClass: Record<MaMucDo, string> = { 1: "level-easy", 2: "level-medium", 3: "level-hard" };

function thongBaoLoi(error: unknown) {
  return error instanceof LoiApiHttp ? error.message : "Không thể kết nối máy chủ. Vui lòng thử lại.";
}

function laHuy(error: unknown) {
  return error instanceof DOMException && error.name === "AbortError";
}

type Editor =
  | { mode: "create" }
  | { mode: "edit"; maCH: number; chiTiet: CauHoiChiTiet | null };

export default function TrangNganHangCauHoi() {
  const [kqhtList, setKqhtList] = useState<KqhtDto[]>([]);
  const [query, setQuery] = useState("");
  const [tuKhoa, setTuKhoa] = useState("");
  const [thamSoUrl] = useSearchParams();
  // Mở từ trang Danh mục KQHT: ?maKQHT=<mã> lọc sẵn theo KQHT đó.
  const [maKQHT, setMaKQHT] = useState<number | "">(() => {
    const giaTri = Number(thamSoUrl.get("maKQHT"));
    return Number.isInteger(giaTri) && giaTri > 0 ? giaTri : "";
  });
  // Mở từ trang Mức độ câu hỏi: ?maMD=1|2|3 lọc sẵn theo mức độ.
  const [maMD, setMaMD] = useState<MaMucDo | "">(() => {
    const giaTri = Number(thamSoUrl.get("maMD"));
    return giaTri === 1 || giaTri === 2 || giaTri === 3 ? giaTri : "";
  });
  const [trangThai, setTrangThai] = useState<TrangThaiSuDung | "">("");
  const [sapXep, setSapXep] = useState("-ngayCapNhat");
  const [trang, setTrang] = useState(1);
  const [data, setData] = useState<TrangDuLieu<CauHoiTomTat> | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [success, setSuccess] = useState<string | null>(null);

  const [editor, setEditor] = useState<Editor | null>(null);
  const [form, setForm] = useState<TrangThaiBieuMauCauHoi>(() => taoFormTrong());
  const [formErrors, setFormErrors] = useState<LoiBieuMauCauHoi>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [hinhMoi, setHinhMoi] = useState<Map<number, HinhMoiTam>>(() => new Map());
  const [loiAnh, setLoiAnh] = useState<Partial<Record<KhoaO, string>>>({});
  const demHinhMoi = useRef(0);
  const urlHinhMoi = useRef(new Set<string>());
  const conTro = useRef<Partial<Record<KhoaO, number>>>({});

  const [confirm, setConfirm] = useState<{ kind: "toggle" | "delete"; item: CauHoiTomTat } | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [confirmError, setConfirmError] = useState<string | null>(null);

  const lamMoi = useCallback(() => setReloadKey((value) => value + 1), []);

  /** Bỏ ảnh mới chưa lưu và thu hồi object URL của chúng. */
  const donHinhMoi = useCallback(() => {
    urlHinhMoi.current.forEach((url) => URL.revokeObjectURL(url));
    urlHinhMoi.current.clear();
    demHinhMoi.current = 0;
    conTro.current = {};
    setHinhMoi(new Map());
    setLoiAnh({});
  }, []);

  const dongEditor = useCallback(() => {
    setEditor(null);
    donHinhMoi();
  }, [donHinhMoi]);

  useEffect(() => () => urlHinhMoi.current.forEach((url) => URL.revokeObjectURL(url)), []);

  // Gõ tìm kiếm: chờ người dùng ngừng gõ 300 ms mới gọi API.
  useEffect(() => {
    if (query.trim() === tuKhoa) return;
    const timer = window.setTimeout(() => { setTuKhoa(query.trim()); setTrang(1); }, 300);
    return () => window.clearTimeout(timer);
  }, [query, tuKhoa]);

  useEffect(() => {
    const controller = new AbortController();
    kqhtApi.danhSach(controller.signal).then(setKqhtList).catch(() => undefined);
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setLoadError(null);
    cauHoiApi.danhSach({
      tuKhoa,
      maKQHT: maKQHT === "" ? undefined : maKQHT,
      maMD: maMD === "" ? undefined : maMD,
      trangThai: trangThai === "" ? undefined : trangThai,
      sapXep,
      trang,
      kichThuocTrang: KICH_THUOC_TRANG,
    }, controller.signal)
      .then((result) => {
        // Trang hiện tại trống sau khi xóa câu cuối: lùi về trang cuối còn dữ liệu.
        if (result.duLieu.length === 0 && trang > 1 && result.tongSoTrang > 0) setTrang(result.tongSoTrang);
        else setData(result);
      })
      .catch((error: unknown) => { if (!laHuy(error)) setLoadError(thongBaoLoi(error)); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [tuKhoa, maKQHT, maMD, trangThai, sapXep, trang, reloadKey]);

  useEffect(() => {
    if (!editor) return undefined;
    const handleKeyDown = (event: KeyboardEvent) => { if (event.key === "Escape" && !submitting) dongEditor(); };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [editor, submitting, dongEditor]);

  const kqhtDangDung = kqhtList.filter((item) => item.trangThai === "dang_su_dung");
  // Tên KQHT theo mã, để cột KQHT chỉ hiện ký hiệu nhưng rê chuột vẫn thấy tên đầy đủ.
  const tenKqht = new Map(kqhtList.map((item) => [item.maKQHT, item.tenKQHT]));

  function doiLoc<T>(setter: (value: T) => void) {
    return (value: T) => { setter(value); setTrang(1); };
  }

  function moThem() {
    donHinhMoi();
    setForm(taoFormTrong(maKQHT !== "" && kqhtDangDung.some((item) => item.maKQHT === maKQHT) ? maKQHT : ""));
    setFormErrors({});
    setSubmitError(null);
    setEditor({ mode: "create" });
  }

  async function moSua(maCH: number) {
    donHinhMoi();
    setFormErrors({});
    setSubmitError(null);
    setEditor({ mode: "edit", maCH, chiTiet: null });
    try {
      const chiTiet = await cauHoiApi.chiTiet(maCH);
      setForm(formTuChiTiet(chiTiet));
      setEditor({ mode: "edit", maCH, chiTiet });
    } catch (error) {
      setSubmitError(thongBaoLoi(error));
    }
  }

  function capNhatForm<K extends keyof TrangThaiBieuMauCauHoi>(key: K, value: TrangThaiBieuMauCauHoi[K]) {
    setForm((current) => ({ ...current, [key]: value }));
    setFormErrors((current) => ({ ...current, [key]: undefined }));
  }

  function chenAnh(khoa: KhoaO, files: FileList | null) {
    if (!files || files.length === 0) return;
    const ban = new Map(hinhMoi);
    let chu = form[khoa];
    let viTri = conTro.current[khoa] ?? null;
    let soDangDung = soAnhMoiDangDung(form);
    let loi: string | undefined;
    for (const file of Array.from(files)) {
      const thongBao = loiTepAnh(file, soDangDung);
      if (thongBao) { loi = thongBao; break; }
      const k = ++demHinhMoi.current;
      const url = URL.createObjectURL(file);
      urlHinhMoi.current.add(url);
      ban.set(k, { k, file, url });
      const kyHieu = kyHieuMoi(k);
      const truoc = chu.length;
      chu = chenTaiConTro(chu, viTri, kyHieu);
      viTri = (viTri ?? truoc) + (chu.length - truoc);
      soDangDung++;
    }
    conTro.current[khoa] = viTri ?? chu.length;
    setHinhMoi(ban);
    setLoiAnh((current) => ({ ...current, [khoa]: loi }));
    capNhatForm(khoa, chu);
  }

  function xoaAnh(khoa: KhoaO, kyHieu: string) {
    delete conTro.current[khoa];
    setLoiAnh((current) => ({ ...current, [khoa]: undefined }));
    capNhatForm(khoa, goKyHieu(form[khoa], kyHieu));
  }

  /** Ghi nhớ vị trí con trỏ của ô để chèn ảnh đúng chỗ sau khi bấm nút (ô đã mất focus). */
  function ghiConTro(khoa: KhoaO, textarea: HTMLTextAreaElement) {
    conTro.current[khoa] = textarea.selectionEnd;
  }

  /** Nút chèn ảnh và ảnh xem trước của một ô; danh sách ảnh suy ra từ ký hiệu trong chữ. */
  function anhCuaO(khoa: KhoaO, nhan: string) {
    const viTri = VI_TRI_CUA_O[khoa];
    const dsKyHieu = kyHieuTrongChu(form[khoa], viTri);
    return (
      <>
        <div className="qf-image-tools">
          <label className={`qf-image-button${submitting ? " is-disabled" : ""}`}>
            <input
              accept={LOAI_ANH.join(",")}
              aria-label={`Chèn ảnh vào ${nhan}`}
              className="sr-only"
              disabled={submitting}
              multiple
              onChange={(event) => { chenAnh(khoa, event.target.files); event.target.value = ""; }}
              type="file"
            />
            <BieuTuong name="image" size={15} /> Chèn ảnh
          </label>
          {loiAnh[khoa] && <small className="field-error">{loiAnh[khoa]}</small>}
        </div>
        {dsKyHieu.length > 0 && (
          <div className="question-image-grid qf-image-grid">
            {dsKyHieu.map((kh, index) => {
              const cu = kh.loai === "cu" ? editingDetail?.hinhAnh.find((hinh) => hinh.viTri === viTri && hinh.thuTu === kh.thuTu) : undefined;
              const moi = kh.loai === "moi" ? hinhMoi.get(kh.k) : undefined;
              return (
                <figure key={`${kh.kyHieu}-${index}`}>
                  {moi ? <img alt={`${nhan} – ảnh mới`} className="question-image" src={moi.url} />
                    : cu ? <HinhCauHoi alt={cu.altText ?? `${TEN_VI_TRI[cu.viTri]} – hình ${cu.thuTu}`} url={cu.url} />
                      : <span className="question-image-fallback">Không tìm thấy hình</span>}
                  <figcaption>
                    <code>{kh.kyHieu}</code>
                    <button aria-label={`Xóa ảnh ${kh.kyHieu}`} className="qf-image-remove" disabled={submitting} onClick={() => xoaAnh(khoa, kh.kyHieu)} title="Xóa ảnh" type="button"><BieuTuong name="x" size={14} /></button>
                  </figcaption>
                </figure>
              );
            })}
          </div>
        )}
      </>
    );
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!editor) return;
    const errors = kiemTraForm(form, editor.mode === "create");
    setFormErrors(errors);
    setSubmitError(null);
    if (Object.keys(errors).length > 0) return;

    setSubmitting(true);
    try {
      const { chu, tep } = chuanBiGui(form, hinhMoi);
      const formGui = { ...form, ...chu };
      if (editor.mode === "create") {
        const created = await cauHoiApi.tao(yeuCauTao(formGui), tep);
        setSuccess(`Đã thêm câu hỏi ${created.maCauHoi}.`);
      } else if (editor.chiTiet) {
        const updated = await cauHoiApi.sua(editor.maCH, { ...noiDungGui(formGui), phienBan: editor.chiTiet.phienBan }, tep);
        setSuccess(`Đã cập nhật câu hỏi ${updated.maCauHoi}.`);
      }
      dongEditor();
      lamMoi();
    } catch (error) {
      if (error instanceof LoiApiHttp && error.code === "CONCURRENCY_CONFLICT") {
        setSubmitError("Câu hỏi vừa được sửa ở nơi khác. Đóng hộp thoại và mở lại để xem bản mới nhất.");
      } else if (error instanceof LoiApiHttp && Object.keys(error.errors).length > 0) {
        setFormErrors(loiTuServer(error.errors));
        setSubmitError((error.errors.phienBan ?? error.errors.hinhMoi ?? error.errors.duLieu)?.join(" ") ?? null);
      } else {
        setSubmitError(thongBaoLoi(error));
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleConfirm() {
    if (!confirm) return;
    const { kind, item } = confirm;
    setConfirmBusy(true);
    setConfirmError(null);
    try {
      if (kind === "delete") {
        await cauHoiApi.xoa(item.maCH);
        setSuccess(`Đã xóa câu hỏi ${item.maCauHoi}.`);
      } else {
        const moi: TrangThaiSuDung = item.trangThai === "dang_su_dung" ? "ngung_su_dung" : "dang_su_dung";
        await cauHoiApi.doiTrangThai(item.maCH, moi);
        setSuccess(`Câu hỏi ${item.maCauHoi}: ${statusLabels[moi].toLocaleLowerCase("vi")}.`);
      }
      setConfirm(null);
      lamMoi();
    } catch (error) {
      setConfirmError(error instanceof LoiApiHttp && error.code === "QUESTION_IN_USE"
        ? "Câu hỏi đã nằm trong đề thi nên không xóa được. Hãy chuyển sang ngừng sử dụng."
        : thongBaoLoi(error));
    } finally {
      setConfirmBusy(false);
    }
  }

  const editingDetail = editor?.mode === "edit" ? editor.chiTiet : null;
  const editorLoading = editor?.mode === "edit" && !editor.chiTiet && !submitError;

  return (
    <div className="page-stack">
      <section className="page-heading-row">
        <div><h1>Ngân hàng câu hỏi</h1></div>
        <div className="heading-actions">
          <Link className="button button-secondary" to="/quan-tri/cau-hoi/nhap"><BieuTuong name="upload" size={17} /> Nhập từ Word</Link>
          <button className="button button-primary" disabled={kqhtDangDung.length === 0} onClick={moThem} title={kqhtDangDung.length === 0 ? "Cần ít nhất một KQHT đang sử dụng" : undefined} type="button">
            <BieuTuong name="plus" size={17} /> Thêm câu hỏi
          </button>
        </div>
      </section>

      {success && (
        <div className="success-banner" role="status">
          <span><BieuTuong name="check" size={17} /> {success}</span>
          <button aria-label="Đóng thông báo" onClick={() => setSuccess(null)} type="button"><BieuTuong name="x" size={16} /></button>
        </div>
      )}

      <section className="panel table-panel">
        <div className="table-toolbar">
          <div className="search-box"><BieuTuong name="search" size={18} /><input aria-label="Tìm câu hỏi" maxLength={200} onChange={(event) => setQuery(event.target.value)} placeholder="Tìm mã hoặc nội dung" value={query} /></div>
          <select aria-label="Kết quả học tập" onChange={(event) => doiLoc(setMaKQHT)(event.target.value === "" ? "" : Number(event.target.value))} value={maKQHT}>
            <option value="">Tất cả KQHT</option>
            {kqhtList.map((item) => <option key={item.maKQHT} value={item.maKQHT}>{item.kyHieu} — {item.tenKQHT}</option>)}
          </select>
          <select aria-label="Mức độ" onChange={(event) => doiLoc(setMaMD)(event.target.value === "" ? "" : (Number(event.target.value) as MaMucDo))} value={maMD}>
            <option value="">Tất cả mức độ</option>
            {([1, 2, 3] as MaMucDo[]).map((md) => <option key={md} value={md}>{MUC_DO[md]}</option>)}
          </select>
          <select aria-label="Trạng thái" onChange={(event) => doiLoc(setTrangThai)(event.target.value as TrangThaiSuDung | "")} value={trangThai}>
            <option value="">Tất cả trạng thái</option>
            <option value="dang_su_dung">Đang dùng</option>
            <option value="ngung_su_dung">Ngừng dùng</option>
          </select>
          <select aria-label="Sắp xếp" onChange={(event) => doiLoc(setSapXep)(event.target.value)} value={sapXep}>
            <option value="-ngayCapNhat">Mới cập nhật</option>
            <option value="maCauHoi">Mã câu hỏi</option>
            <option value="-ngayTao">Mới thêm</option>
          </select>
        </div>

        {loadError ? (
          <div className="empty-state error-state"><BieuTuong name="alert" size={28} /><strong>Chưa tải được câu hỏi</strong><span>{loadError}</span><button className="button button-secondary" onClick={lamMoi} type="button">Thử lại</button></div>
        ) : (
          <>
            <div className="table-scroll" aria-busy={loading}>
              <table className="data-table ce-records question-table">
                <thead><tr><th>MÃ CÂU HỎI</th><th>NỘI DUNG CÂU HỎI</th><th>KQHT</th><th>MỨC ĐỘ</th><th>TRẠNG THÁI</th><th>CẬP NHẬT</th><th><span className="sr-only">THAO TÁC</span></th></tr></thead>
                <tbody>
                  {(data?.duLieu ?? []).map((item) => (
                    <tr className={item.trangThai === "ngung_su_dung" ? "question-row-muted" : undefined} key={item.maCH}>
                      <td><strong className="question-code">{item.maCauHoi}</strong></td>
                      <td><div className="question-cell"><strong>{item.tomTat}</strong></div></td>
                      <td data-nhan="KQHT"><span className="outcome-badge" title={tenKqht.get(item.kqht.maKQHT)}>{item.kqht.kyHieu}</span></td>
                      <td data-nhan="Mức độ"><span className={`level-badge ${levelClass[item.maMD]}`}>{MUC_DO[item.maMD]}</span></td>
                      <td data-nhan="Trạng thái"><span className={`status-dot ${item.trangThai === "dang_su_dung" ? "status-active" : "status-disabled"}`}>{statusLabels[item.trangThai]}</span></td>
                      <td data-nhan="Cập nhật"><span className="muted-cell">{dinhDangNgay(item.ngayCapNhat)}</span></td>
                      <td>
                        <div className="row-actions">
                          <button aria-label={`Sửa ${item.maCauHoi}`} className="row-action" onClick={() => void moSua(item.maCH)} title="Sửa" type="button"><BieuTuong name="edit" size={16} /></button>
                          <button aria-label={item.trangThai === "dang_su_dung" ? `Ngừng dùng ${item.maCauHoi}` : `Khôi phục ${item.maCauHoi}`} className="row-action" onClick={() => { setConfirmError(null); setConfirm({ kind: "toggle", item }); }} title={item.trangThai === "dang_su_dung" ? "Ngừng sử dụng" : "Khôi phục"} type="button"><BieuTuong name={item.trangThai === "dang_su_dung" ? "lock" : "check"} size={16} /></button>
                          <button aria-label={`Xóa ${item.maCauHoi}`} className="row-action danger" onClick={() => { setConfirmError(null); setConfirm({ kind: "delete", item }); }} title="Xóa" type="button"><BieuTuong name="x" size={16} /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!loading && data?.duLieu.length === 0 && (
              <div className="empty-state"><BieuTuong name="search" size={28} />
                {data.tongSoDong === 0 && !tuKhoa && maKQHT === "" && maMD === "" && trangThai === ""
                  ? <><strong>Chưa có câu hỏi</strong><span>Bấm “Thêm câu hỏi” để tạo câu đầu tiên.</span></>
                  : <><strong>Không tìm thấy câu hỏi</strong><span>Thử thay đổi từ khóa hoặc bộ lọc.</span></>}
              </div>
            )}
            <div className="table-footer">
              <span>{loading && !data ? "Đang tải…" : <><strong>{data?.tongSoDong.toLocaleString("vi-VN") ?? 0}</strong> câu hỏi</>}</span>
              <div className="pagination">
                <button aria-label="Trang trước" disabled={loading || trang <= 1} onClick={() => setTrang((value) => value - 1)} type="button"><BieuTuong name="chevron-left" size={15} /></button>
                <span>Trang {data && data.tongSoTrang > 0 ? data.trang : 0} / {data?.tongSoTrang ?? 0}</span>
                <button aria-label="Trang sau" disabled={loading || !data || trang >= data.tongSoTrang} onClick={() => setTrang((value) => value + 1)} type="button"><BieuTuong name="chevron-right" size={15} /></button>
              </div>
            </div>
          </>
        )}
      </section>

      {editor && (
        <div className="dialog-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !submitting) dongEditor(); }}>
          <section aria-labelledby="question-dialog-title" aria-modal="true" ref={tieuDiemHopThoai} className="form-dialog question-dialog" role="dialog">
            <header>
              <div>
                <div><h3 id="question-dialog-title">{editor.mode === "create" ? "Thêm câu hỏi" : `Sửa câu hỏi ${editingDetail?.maCauHoi ?? ""}`}</h3></div>
              </div>
              <button aria-label="Đóng" className="dialog-close" disabled={submitting} onClick={() => dongEditor()} type="button"><BieuTuong name="x" size={19} /></button>
            </header>
            <form noValidate onSubmit={handleSubmit}>
              <div className="dialog-body">
                {submitError && <div className="form-alert" role="alert"><BieuTuong name="alert" size={16} /><span>{submitError}</span></div>}
                {editorLoading ? (
                  <div className="outcomes-loading" aria-label="Đang tải câu hỏi">{[1, 2, 3].map((item) => <span key={item} />)}</div>
                ) : (editor.mode === "create" || editingDetail) && (
                  <>
                    {editingDetail && editingDetail.soDeDaDung > 0 && (
                      <div className="form-warning"><BieuTuong name="alert-triangle" size={16} /><span>Câu hỏi đã nằm trong {editingDetail.soDeDaDung} đề. Đề đã sinh giữ bản sao cũ; nội dung mới chỉ áp dụng cho đề sinh sau.</span></div>
                    )}
                    <section className="qf-section">
                      <div className="qf-section-head"><h4>Phân loại</h4>{editor.mode === "edit" && <small>Không đổi được sau khi tạo</small>}</div>
                      <div className="qf-meta">
                        <label className="dialog-field"><span>Kết quả học tập <em>*</em></span>
                          <select disabled={editor.mode === "edit"} onChange={(event) => capNhatForm("maKQHT", event.target.value === "" ? "" : Number(event.target.value))} value={form.maKQHT}>
                            <option value="">Chọn KQHT</option>
                            {(editor.mode === "create" ? kqhtDangDung : kqhtList).map((item) => <option key={item.maKQHT} value={item.maKQHT}>{item.kyHieu} — {item.tenKQHT}</option>)}
                          </select>
                          {formErrors.maKQHT && <small className="field-error">{formErrors.maKQHT}</small>}
                        </label>
                        <div className="dialog-field"><span id="qf-level-label">Mức độ <em>*</em></span>
                          <div aria-labelledby="qf-level-label" className="qf-levels" role="radiogroup">
                            {([1, 2, 3] as MaMucDo[]).map((md) => (
                              <label className={`qf-level ${levelClass[md]}${form.maMD === md ? " is-active" : ""}`} key={md}>
                                <input checked={form.maMD === md} className="sr-only" disabled={editor.mode === "edit"} name="maMD" onChange={() => capNhatForm("maMD", md)} type="radio" />
                                {MUC_DO[md]}
                              </label>
                            ))}
                          </div>
                          {formErrors.maMD && <small className="field-error">{formErrors.maMD}</small>}
                        </div>
                      </div>
                    </section>

                    <section className="qf-section">
                      <div className="qf-section-head"><h4><label htmlFor="qf-noi-dung">Nội dung câu hỏi <em>*</em></label></h4><small>{form.noiDung.length}/{GIOI_HAN.noiDung}</small></div>
                      <div className="dialog-field qf-stem">
                        <textarea data-focus="" id="qf-noi-dung" maxLength={GIOI_HAN.noiDung} onChange={(event) => { capNhatForm("noiDung", event.target.value); ghiConTro("noiDung", event.currentTarget); }} onSelect={(event) => ghiConTro("noiDung", event.currentTarget)} placeholder="Nhập nội dung câu hỏi…" rows={4} value={form.noiDung} />
                        {formErrors.noiDung && <small className="field-error">{formErrors.noiDung}</small>}
                        {anhCuaO("noiDung", "nội dung")}
                      </div>
                    </section>

                    <section className="qf-section">
                      <div className="qf-section-head"><h4 id="qf-answer-label">Phương án trả lời <em>*</em></h4><small>Bấm chữ cái để chọn đáp án đúng</small></div>
                      <div aria-labelledby="qf-answer-label" className="qf-options" role="radiogroup">
                        {DAP_AN.map((dapAn) => {
                          const key = phuongAnKey(dapAn);
                          const dung = form.dapAnDung === dapAn;
                          return (
                            <div className={`qf-option${dung ? " is-correct" : ""}${formErrors[key] ? " has-error" : ""}`} key={dapAn}>
                              <label className="qf-letter" title={dung ? "Đáp án đúng" : `Chọn ${dapAn} là đáp án đúng`}>
                                <input aria-label={`Đáp án đúng là ${dapAn}`} checked={dung} className="sr-only" name="dapAnDung" onChange={() => capNhatForm("dapAnDung", dapAn)} type="radio" />
                                {dung ? <BieuTuong name="check" size={17} /> : dapAn}
                              </label>
                              <div className="qf-option-body">
                                <textarea aria-label={`Phương án ${dapAn}`} maxLength={GIOI_HAN.phuongAn} onChange={(event) => { capNhatForm(key, event.target.value); ghiConTro(key, event.currentTarget); }} onSelect={(event) => ghiConTro(key, event.currentTarget)} placeholder={`Phương án ${dapAn}`} rows={2} value={form[key]} />
                                {formErrors[key] && <small className="field-error">{formErrors[key]}</small>}
                                {anhCuaO(key, `phương án ${dapAn}`)}
                              </div>
                              {dung && <span className="qf-correct-tag">Đáp án đúng</span>}
                            </div>
                          );
                        })}
                      </div>
                      {formErrors.dapAnDung && <small className="field-error">{formErrors.dapAnDung}</small>}
                    </section>

                    <section className="qf-section">
                      <div className="qf-section-head"><h4><label htmlFor="qf-ghi-chu">Ghi chú</label></h4><small>Không hiện cho thí sinh</small></div>
                      <div className="dialog-field">
                        <textarea id="qf-ghi-chu" maxLength={GIOI_HAN.ghiChu} onChange={(event) => capNhatForm("ghiChu", event.target.value)} placeholder="Ví dụ: mã chuẩn đầu ra IU05.2.1.1" rows={2} value={form.ghiChu} />
                        {formErrors.ghiChu && <small className="field-error">{formErrors.ghiChu}</small>}
                      </div>
                    </section>

                  </>
                )}
              </div>
              <footer className="qf-footer">
                {!editorLoading && (editor.mode === "create" || editingDetail) && <span className="qf-summary">Đáp án đúng: <strong>{form.dapAnDung}</strong></span>}
                <button className="button button-secondary" disabled={submitting} onClick={() => dongEditor()} type="button">Hủy</button>
                <button className="button button-primary" disabled={submitting || editorLoading || (editor.mode === "edit" && !editingDetail)} type="submit">
                  {submitting ? "Đang lưu…" : editor.mode === "create" ? <><BieuTuong name="plus" size={16} /> Thêm câu hỏi</> : <><BieuTuong name="check" size={16} /> Lưu thay đổi</>}
                </button>
              </footer>
            </form>
          </section>
        </div>
      )}

      {confirm && (
        <HopThoaiXacNhan
          busy={confirmBusy}
          confirmLabel={confirm.kind === "delete" ? "Xóa câu hỏi" : confirm.item.trangThai === "dang_su_dung" ? "Ngừng sử dụng" : "Khôi phục"}
          danger={confirm.kind === "delete"}
          error={confirmError}
          onCancel={() => setConfirm(null)}
          onConfirm={handleConfirm}
          title={confirm.kind === "delete" ? `Xóa câu hỏi ${confirm.item.maCauHoi}?` : confirm.item.trangThai === "dang_su_dung" ? `Ngừng dùng ${confirm.item.maCauHoi}?` : `Khôi phục ${confirm.item.maCauHoi}?`}
        >
          {confirm.kind === "delete"
            ? <p>Xóa vĩnh viễn câu hỏi này. Chỉ xóa được câu chưa nằm trong đề thi nào; thao tác không hoàn tác được.</p>
            : confirm.item.trangThai === "dang_su_dung"
              ? <p>Câu hỏi sẽ không được chọn khi sinh đề mới. Các đề đã sinh không bị ảnh hưởng.</p>
              : <p>Câu hỏi sẽ được dùng lại khi sinh đề mới.</p>}
        </HopThoaiXacNhan>
      )}
    </div>
  );
}
