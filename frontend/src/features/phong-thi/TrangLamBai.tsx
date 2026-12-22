import { tieuDiemHopThoai } from "../../components/tieuDiemHopThoai";
import { memo, useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";

import { BieuTuong } from "../../components/BieuTuong";
import { LogoCampusExam } from "../../components/LogoCampusExam";
import { LoiApiHttp } from "../../services/khachHttp";
import type { BaiLam, DapAn, KetQuaNop, ThayDoiTraLoi } from "../../types/api";
import { toiApi } from "../cong-thi-sinh/api";
import { NoiDungCoHinh } from "../de-thi/NoiDungCoHinh";
import { useTaiKhoan } from "../xac-thuc/NhaCungCapXacThuc";

const CHU_CAI: DapAn[] = ["A", "B", "C", "D"];
const CHU_KY_LUU_MS = 3000;
/** Không có thay đổi thì vẫn hỏi máy chủ định kỳ để nhận hạn mới (cộng giờ) và giờ máy chủ. */
const CHU_KY_DONG_BO_MS = 15000;
const dinhDangDiem = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 2 });
const dinhDangGio = new Intl.DateTimeFormat("vi-VN", { hour: "2-digit", minute: "2-digit" });

type TraLoiCau = { dapAnChon: DapAn | null; danhDau: boolean };
type TrangThaiLuu = "da_luu" | "dang_luu" | "cho_luu" | "mat_ket_noi";
type ManHinh =
  | { loai: "dang_tai" }
  | { loai: "loi"; tieuDe: string; noiDung: string }
  | { loai: "lam_bai" }
  | { loai: "ket_qua"; ketQua: KetQuaNop };

const hai = (n: number) => String(n).padStart(2, "0");

function dinhDangThoiGian(giay: number) {
  const gio = Math.floor(giay / 3600);
  const phut = Math.floor((giay % 3600) / 60);
  return gio > 0 ? `${gio}:${hai(phut)}:${hai(giay % 60)}` : `${hai(phut)}:${hai(giay % 60)}`;
}

/** Thay đổi chưa gửi được lưu tạm trong trình duyệt để không mất khi tải lại trang lúc mất mạng. */
const khoaChoLuu = (maBL: number) => `campusexam-cho-luu-${maBL}`;

function docChoLuu(maBL: number): Map<number, ThayDoiTraLoi> {
  try {
    const raw = window.sessionStorage.getItem(khoaChoLuu(maBL));
    const ds = raw ? (JSON.parse(raw) as ThayDoiTraLoi[]) : [];
    return new Map(ds.map((td) => [td.ttCau, td]));
  } catch {
    return new Map();
  }
}

function ghiChoLuu(maBL: number, choLuu: Map<number, ThayDoiTraLoi>) {
  try {
    if (choLuu.size === 0) window.sessionStorage.removeItem(khoaChoLuu(maBL));
    else window.sessionStorage.setItem(khoaChoLuu(maBL), JSON.stringify([...choLuu.values()]));
  } catch {
    /* Không có sessionStorage thì vẫn lưu qua mạng như thường. */
  }
}

/** Gộp thay đổi mới vào thay đổi đang chờ của cùng câu. */
function gop(cu: ThayDoiTraLoi | undefined, moi: ThayDoiTraLoi): ThayDoiTraLoi {
  return { ...cu, ...moi, ttCau: moi.ttCau };
}

const BangCau = memo(function BangCau({ cauHoi, traLoi, cauHienTai, chon }: {
  cauHoi: BaiLam["cauHoi"];
  traLoi: ReadonlyMap<number, TraLoiCau>;
  cauHienTai: number;
  chon: (so: number) => void;
}) {
  return (
    <div className="pt-grid" id="pt-bang-cau">
      {cauHoi.map(({ ttCau: so }) => {
        const tl = traLoi.get(so);
        const daLam = !!tl?.dapAnChon;
        const xemLai = !!tl?.danhDau;
        return (
          <button
            aria-current={so === cauHienTai ? "step" : undefined}
            aria-label={`Câu ${so}${daLam ? ", đã trả lời" : ", chưa trả lời"}${xemLai ? ", đánh dấu xem lại" : ""}`}
            className={[daLam ? "da-lam" : "", xemLai ? "danh-dau" : "", so === cauHienTai ? "hien-tai" : ""].join(" ")}
            key={so}
            onClick={() => chon(so)}
            type="button"
          >
            {so}
            {daLam && <BieuTuong name="check" className="pt-done" size={12} />}
            {xemLai && <BieuTuong name="flag" className="pt-review" size={12} />}
          </button>
        );
      })}
    </div>
  );
});

export default function TrangLamBai() {
  const navigate = useNavigate();
  const taiKhoan = useTaiKhoan();
  const [params] = useSearchParams();
  const maKT = Number(params.get("maKT")) || null;

  const [manHinh, setManHinh] = useState<ManHinh>({ loai: "dang_tai" });
  const [bai, setBai] = useState<BaiLam | null>(null);
  const [traLoi, setTraLoi] = useState<Map<number, TraLoiCau>>(new Map());
  const [cauHienTai, setCauHienTai] = useState(1);
  const [hienDanhSach, setHienDanhSach] = useState(() => !window.matchMedia("(max-width: 900px)").matches);
  const [xacNhanNop, setXacNhanNop] = useState(false);
  const [dangNop, setDangNop] = useState(false);
  const [loiNop, setLoiNop] = useState<string | null>(null);
  const [trangThaiLuu, setTrangThaiLuu] = useState<TrangThaiLuu>("da_luu");
  const [hanNop, setHanNop] = useState<number>(0);
  // Giờ máy chủ = mốc máy chủ lần đồng bộ cuối + thời gian trôi theo performance.now (không phụ thuộc
  // đồng hồ thiết bị bị chỉnh tới hay lùi).
  const [mocServer, setMocServer] = useState<{ server: number; perf: number }>({ server: 0, perf: 0 });
  const [tick, setTick] = useState(() => performance.now());

  const choLuu = useRef<Map<number, ThayDoiTraLoi>>(new Map());
  /** Lô đang gửi, chưa có xác nhận của máy chủ; nộp bài phải gửi kèm. */
  const loDangGui = useRef<ThayDoiTraLoi[]>([]);
  const dangGui = useRef(false);
  const daKetThuc = useRef(false);
  const lanNopTuDong = useRef(0);
  const lanDongBo = useRef(0);
  /** Gọi nộp bài từ guiLo (khai báo sau) khi máy chủ báo bài đã đóng, để hiện kết quả. */
  const layKetQuaKhiDong = useRef<() => void>(() => undefined);
  /** Số lô tăng dần trong phiên, không lùi khi đồng hồ thiết bị lùi. */
  const loCuoi = useRef(0);

  const soCau = bai?.cauHoi.length ?? 0;
  const gioServer = mocServer.server + (tick - mocServer.perf);
  const conLaiMs = hanNop > 0 ? hanNop - gioServer : Number.POSITIVE_INFINITY;
  const conLaiGiay = Number.isFinite(conLaiMs) ? Math.max(0, Math.ceil(conLaiMs / 1000)) : 0;

  const soLoMoi = useCallback(() => {
    loCuoi.current = Math.max(Date.now(), loCuoi.current + 1);
    return loCuoi.current;
  }, []);

  const dongBoGio = useCallback((gio: string) => {
    setMocServer({ server: new Date(gio).getTime(), perf: performance.now() });
    lanDongBo.current = performance.now();
  }, []);

  const ketThuc = useCallback((tieuDe: string, noiDung: string) => {
    daKetThuc.current = true;
    setManHinh({ loai: "loi", tieuDe, noiDung });
  }, []);

  /**
   * Gửi các thay đổi đang chờ thành một lô; lỗi mạng thì giữ lại để gửi lần sau. Không có thay đổi
   * thì chỉ đồng bộ hạn nộp và giờ máy chủ khi đã quá chu kỳ (hoặc khi được yêu cầu).
   * Trả về hạn nộp và giờ máy chủ nhận được, null nếu không gửi hoặc lỗi.
   */
  const guiLo = useCallback(async (batBuocDongBo = false): Promise<{ hanNop: number; gioServer: number } | null> => {
    if (!bai || !maKT || dangGui.current || daKetThuc.current) return null;
    const canDongBo = batBuocDongBo || performance.now() - lanDongBo.current >= CHU_KY_DONG_BO_MS;
    if (choLuu.current.size === 0 && !canDongBo) return null;
    dangGui.current = true;
    const lo = [...choLuu.current.values()];
    loDangGui.current = lo;
    choLuu.current = new Map();
    if (lo.length > 0) setTrangThaiLuu("dang_luu");
    const soLo = soLoMoi();
    const traVeHangCho = () => {
      // Thay đổi mới hơn của cùng câu được giữ.
      for (const td of lo) choLuu.current.set(td.ttCau, gop(td, choLuu.current.get(td.ttCau) ?? { ttCau: td.ttCau }));
    };
    try {
      const kq = await toiApi.luu(maKT, { soThuTuLo: soLo, thayDoi: lo });
      const han = new Date(kq.hanNop).getTime();
      setHanNop(han);
      dongBoGio(kq.luuLuc);
      if (kq.loDaLuu !== soLo) {
        // Máy chủ coi lô này là cũ (đã có lô số lớn hơn): chưa được lưu, gửi lại với số lớn hơn.
        loCuoi.current = Math.max(loCuoi.current, kq.loDaLuu);
        traVeHangCho();
      }
      setTrangThaiLuu(choLuu.current.size > 0 ? "cho_luu" : "da_luu");
      return { hanNop: han, gioServer: new Date(kq.luuLuc).getTime() };
    } catch (error) {
      traVeHangCho();
      if (daKetThuc.current) return null;
      if (error instanceof LoiApiHttp && error.code === "ATTEMPT_CLOSED") {
        // Hết giờ hoặc giám thị thu bài: lệnh nộp trả lại kết quả của bài đã đóng.
        layKetQuaKhiDong.current();
      } else {
        setTrangThaiLuu("mat_ket_noi");
      }
      return null;
    } finally {
      loDangGui.current = [];
      if (!daKetThuc.current) ghiChoLuu(bai.maBL, choLuu.current);
      dangGui.current = false;
    }
  }, [bai, maKT, soLoMoi, dongBoGio]);

  // Vào phòng thi: bắt đầu hoặc tiếp tục bài, khôi phục thay đổi chưa gửi.
  useEffect(() => {
    if (!maKT) {
      setManHinh({ loai: "loi", tieuDe: "Không có kỳ thi", noiDung: "Hãy vào phòng thi từ trang chi tiết kỳ thi." });
      return;
    }
    let huy = false;
    toiApi.batDau(maKT)
      .then((ketQua) => {
        if (huy) return;
        const daLuu = new Map<number, TraLoiCau>(ketQua.traLoi.map((tl) => [tl.ttCau, { dapAnChon: tl.dapAnChon, danhDau: tl.danhDau }]));
        const choGui = docChoLuu(ketQua.maBL);
        for (const td of choGui.values()) {
          const cu = daLuu.get(td.ttCau) ?? { dapAnChon: null, danhDau: false };
          daLuu.set(td.ttCau, {
            dapAnChon: td.dapAnChon === undefined ? cu.dapAnChon : td.dapAnChon || null,
            danhDau: td.danhDau ?? cu.danhDau,
          });
        }
        choLuu.current = choGui;
        setTraLoi(daLuu);
        dongBoGio(ketQua.gioServer);
        setHanNop(new Date(ketQua.hanNop).getTime());
        setTrangThaiLuu(choGui.size > 0 ? "cho_luu" : "da_luu");
        setBai(ketQua);
        setManHinh({ loai: "lam_bai" });
      })
      .catch((error: unknown) => {
        if (huy) return;
        if (error instanceof LoiApiHttp && error.code === "ATTEMPT_CLOSED") {
          ketThuc("Bài làm đã đóng", "Bạn đã nộp bài hoặc hệ thống đã thu bài. Không thể làm lại.");
        } else if (error instanceof LoiApiHttp && error.code === "EXAM_NOT_OPEN") {
          ketThuc("Phòng thi chưa mở", error.message);
        } else {
          ketThuc("Không vào được phòng thi", error instanceof Error ? error.message : "Đã có lỗi xảy ra.");
        }
      });
    return () => { huy = true; };
  }, [maKT, ketThuc, dongBoGio]);

  // Đồng hồ và tự lưu định kỳ.
  useEffect(() => {
    if (manHinh.loai !== "lam_bai") return undefined;
    const dongHo = window.setInterval(() => setTick(performance.now()), 250);
    const luu = window.setInterval(() => void guiLo(), CHU_KY_LUU_MS);
    // Quay lại tab (hoặc máy thức dậy sau sleep): đồng bộ lại hạn và giờ máy chủ ngay.
    const khiHien = () => { if (document.visibilityState === "visible") void guiLo(true); };
    document.addEventListener("visibilitychange", khiHien);
    return () => {
      window.clearInterval(dongHo);
      window.clearInterval(luu);
      document.removeEventListener("visibilitychange", khiHien);
    };
  }, [manHinh.loai, guiLo]);

  /** Nộp bài kèm các thay đổi chưa gửi; dùng cả khi hết giờ. */
  const nopBai = useCallback(async () => {
    if (!bai || !maKT || daKetThuc.current) return;
    setDangNop(true);
    setLoiNop(null);
    // Gộp lô đang gửi (chưa được xác nhận) với thay đổi mới hơn đang chờ, theo từng câu.
    const gom = new Map<number, ThayDoiTraLoi>();
    for (const td of loDangGui.current) gom.set(td.ttCau, td);
    for (const td of choLuu.current.values()) gom.set(td.ttCau, gop(gom.get(td.ttCau), td));
    const lo = [...gom.values()];
    try {
      const ketQua = await toiApi.nop(maKT, { soThuTuLo: soLoMoi(), thayDoi: lo });
      daKetThuc.current = true;
      choLuu.current = new Map();
      ghiChoLuu(bai.maBL, choLuu.current);
      setXacNhanNop(false);
      setManHinh({ loai: "ket_qua", ketQua });
    } catch (error) {
      setLoiNop(error instanceof Error ? `Chưa nộp được: ${error.message}. Hãy thử lại.` : "Chưa nộp được bài. Hãy thử lại.");
      setXacNhanNop(true);
    } finally {
      setDangNop(false);
    }
  }, [bai, maKT, soLoMoi]);

  useEffect(() => { layKetQuaKhiDong.current = () => void nopBai(); }, [nopBai]);

  // Hết giờ theo giờ máy chủ ước tính: hỏi lại máy chủ trước (có thể đã được cộng giờ), chỉ nộp khi
  // máy chủ xác nhận đã hết hạn hoặc không hỏi được. Thử lại tối đa mỗi 5 giây.
  useEffect(() => {
    if (manHinh.loai !== "lam_bai" || hanNop <= 0 || conLaiMs > 0 || dangNop) return;
    if (tick - lanNopTuDong.current < 5000) return;
    if (dangGui.current) return; // Đợi lần lưu đang chạy xong rồi mới hỏi lại máy chủ.
    lanNopTuDong.current = tick;
    void (async () => {
      const kq = await guiLo(true);
      if (daKetThuc.current) return;
      if (kq && kq.hanNop > kq.gioServer) return;
      await nopBai();
    })();
  }, [manHinh.loai, hanNop, conLaiMs, dangNop, nopBai, guiLo, tick]);

  // Cảnh báo khi đóng tab hoặc tải lại trang giữa giờ thi.
  useEffect(() => {
    if (manHinh.loai !== "lam_bai") return undefined;
    const chan = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", chan);
    return () => window.removeEventListener("beforeunload", chan);
  }, [manHinh.loai]);

  const tieuDeCau = useRef<HTMLHeadingElement>(null);

  const ghiThayDoi = useCallback((td: ThayDoiTraLoi) => {
    choLuu.current.set(td.ttCau, gop(choLuu.current.get(td.ttCau), td));
    if (bai) ghiChoLuu(bai.maBL, choLuu.current);
    setTrangThaiLuu((cu) => (cu === "mat_ket_noi" ? cu : "cho_luu"));
  }, [bai]);

  const chonPhuongAn = useCallback((ttCau: number, nhan: DapAn) => {
    setTraLoi((cu) => {
      const moi = new Map(cu);
      moi.set(ttCau, { danhDau: cu.get(ttCau)?.danhDau ?? false, dapAnChon: nhan });
      return moi;
    });
    ghiThayDoi({ ttCau, dapAnChon: nhan });
  }, [ghiThayDoi]);

  const doiDanhDau = useCallback((ttCau: number) => {
    const danhDau = !(traLoi.get(ttCau)?.danhDau ?? false);
    setTraLoi((cu) => {
      const moi = new Map(cu);
      moi.set(ttCau, { dapAnChon: cu.get(ttCau)?.dapAnChon ?? null, danhDau });
      return moi;
    });
    ghiThayDoi({ ttCau, danhDau });
  }, [ghiThayDoi, traLoi]);

  const chuyenCau = useCallback((so: number) => {
    setCauHienTai(Math.min(soCau, Math.max(1, so)));
    void guiLo();
  }, [soCau, guiLo]);

  // Phím tắt: A–D hoặc 1–4 chọn phương án, ← → chuyển câu, Esc đóng hộp thoại nộp bài.
  useEffect(() => {
    if (manHinh.loai !== "lam_bai") return undefined;
    function xuLyPhim(event: KeyboardEvent) {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.target instanceof HTMLInputElement && event.target.type === "text") return;
      if (xacNhanNop) {
        if (event.key === "Escape" && !dangNop) setXacNhanNop(false);
        return;
      }
      const i = Math.max("abcd".indexOf(event.key.toLowerCase()), "1234".indexOf(event.key));
      if (i >= 0) chonPhuongAn(cauHienTai, CHU_CAI[i]);
      else if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
        // Chặn điều hướng mặc định của nhóm radio, nếu không trình duyệt tự chọn phương án ở câu mới.
        event.preventDefault();
        chuyenCau(cauHienTai + (event.key === "ArrowRight" ? 1 : -1));
        if (event.target instanceof HTMLInputElement && event.target.type === "radio") {
          event.target.blur();
          window.requestAnimationFrame(() => tieuDeCau.current?.focus());
        }
      }
    }
    window.addEventListener("keydown", xuLyPhim);
    return () => window.removeEventListener("keydown", xuLyPhim);
  }, [manHinh.loai, cauHienTai, xacNhanNop, dangNop, chonPhuongAn, chuyenCau]);

  useEffect(() => {
    const hep = window.matchMedia("(max-width: 900px)");
    const capNhat = () => setHienDanhSach(!hep.matches);
    hep.addEventListener("change", capNhat);
    return () => hep.removeEventListener("change", capNhat);
  }, []);

  const chonTuBang = useCallback((so: number) => {
    chuyenCau(so);
    if (window.matchMedia("(max-width: 900px)").matches) setHienDanhSach(false);
    requestAnimationFrame(() => tieuDeCau.current?.focus({ preventScroll: true }));
  }, [chuyenCau]);

  useEffect(() => {
    tieuDeCau.current?.closest("main")?.scrollTo(0, 0);
    const nut = document.querySelector<HTMLElement>('.pt-grid [aria-current="step"]');
    nut?.scrollIntoView({ block: "nearest" });
  }, [cauHienTai, hienDanhSach]);

  const cau = bai?.cauHoi.find((c) => c.ttCau === cauHienTai);
  const traLoiCau = traLoi.get(cauHienTai);
  const soDaTraLoi = [...traLoi.values()].filter((tl) => tl.dapAnChon).length;
  const soDanhDau = [...traLoi.values()].filter((tl) => tl.danhDau).length;
  const mucThoiGian = conLaiGiay <= 60 ? "nguy-cap" : conLaiGiay <= 5 * 60 ? "sap-het" : "";

  const daDongBo = trangThaiLuu === "da_luu";
  const trangThai = {
    da_luu: soDaTraLoi || soDanhDau ? "Đã lưu" : "Sẵn sàng",
    cho_luu: "Chờ lưu",
    dang_luu: "Đang lưu…",
    mat_ket_noi: "Chưa lưu được",
  }[trangThaiLuu];

  return (
    <>
      <header className="pt-bar">
        <div className="pt-exam">
          <LogoCampusExam className="pt-logo" size={42} />
          <div>
            <strong>{bai?.kyThi.tenKT ?? "Phòng thi"}</strong>
            {bai && <small>Mã đề {bai.kyThi.tenDeCon} · {bai.kyThi.soCau} câu · {bai.kyThi.thoiLuong} phút</small>}
          </div>
        </div>

        {manHinh.loai === "lam_bai" && (
          <div aria-label={`Thời gian còn lại ${dinhDangThoiGian(conLaiGiay)}`} className={`pt-timer ${mucThoiGian}`} role="timer">
            <span className="pt-timer-label"><BieuTuong name={mucThoiGian ? "alert-triangle" : "clock"} size={14} /> {mucThoiGian === "nguy-cap" ? "Còn ≤ 1 phút" : mucThoiGian ? "Còn ≤ 5 phút" : "Thời gian còn lại"}</span>
            <span className="pt-timer-value">{dinhDangThoiGian(conLaiGiay)}</span>
          </div>
        )}

        <div className="pt-bar-end">
          {manHinh.loai === "lam_bai" && trangThaiLuu !== "mat_ket_noi" && (
            <span className={daDongBo ? "pt-save synced" : "pt-save"} role="status">
              <BieuTuong name={daDongBo ? "check" : "clock"} size={16} /> {trangThai}
            </span>
          )}
          {manHinh.loai === "lam_bai" && trangThaiLuu === "mat_ket_noi" && (
            <span className="pt-offline" role="alert">
              <BieuTuong name="wifi-off" size={14} /> Mất kết nối · Thử lại…
            </span>
          )}
          <div className="pt-candidate">
            <strong>{taiKhoan.hoTen}</strong>
            <small>{taiKhoan.msts}</small>
          </div>
        </div>
      </header>

      {manHinh.loai === "dang_tai" && <main className="pt-result"><section className="pt-result-card"><p className="pt-result-meta">Đang mở bài thi…</p></section></main>}

      {manHinh.loai === "loi" && (
        <main className="pt-result">
          <section aria-labelledby="pt-thong-bao" className="pt-result-card">
            <span aria-hidden="true" className="pt-result-icon pt-result-icon-info"><BieuTuong name="info" size={26} /></span>
            <h1 id="pt-thong-bao">{manHinh.tieuDe}</h1>
            <p className="pt-result-meta">{manHinh.noiDung}</p>
            <Link className="button button-primary button-lg" to={maKT ? `/thi-sinh/thi/${maKT}` : "/thi-sinh/thi/tham-gia"}>Về trang kỳ thi</Link>
          </section>
        </main>
      )}

      {manHinh.loai === "ket_qua" && bai && (
        <main className="pt-result">
          <section aria-labelledby="pt-ket-qua" className="pt-result-card">
            <span aria-hidden="true" className="pt-result-icon"><BieuTuong name="check" size={26} /></span>
            <h1 id="pt-ket-qua">{manHinh.ketQua.trangThai === "he_thong_thu" ? "Hết giờ, hệ thống đã thu bài" : "Nộp bài thành công!"}</h1>
            <p className="pt-result-meta">Bài làm của bạn đã được ghi nhận trên hệ thống.</p>
            <dl className="pt-result-info">
              <div><dt>Môn thi</dt><dd>{bai.kyThi.monThi}</dd></div>
              <div><dt>Số câu</dt><dd>{bai.kyThi.soCau}</dd></div>
              <div><dt>Mã đề</dt><dd>{bai.kyThi.tenDeCon}</dd></div>
              <div><dt>{manHinh.ketQua.trangThai === "he_thong_thu" ? "Thời gian thu" : "Thời gian nộp"}</dt><dd>{dinhDangGio.format(new Date(manHinh.ketQua.tgNop))}</dd></div>
            </dl>
            {manHinh.ketQua.hienDiem && manHinh.ketQua.diem !== null ? (
              <div className="pt-result-score">
                <span>Điểm bài thi</span>
                <strong>{dinhDangDiem.format(manHinh.ketQua.diem)}</strong>
              </div>
            ) : (
              <p className="pt-result-hidden">Kỳ thi này không hiển thị điểm ngay.</p>
            )}
            <button className="button button-primary button-lg" onClick={() => navigate("/thi-sinh")} type="button"><BieuTuong name="home" size={18} /> Về trang chủ</button>
            <Link className="button button-secondary" to="/thi-sinh/thi/lich-su">Xem lịch sử thi</Link>
          </section>
        </main>
      )}

      {manHinh.loai === "lam_bai" && bai && cau && (
        <div className="pt-body co-danh-sach">
          <main className="pt-main">
            <article aria-labelledby="pt-noi-dung" className="pt-question">
              <div className="pt-question-meta">
                <span className="pt-question-no">Câu {cauHienTai}/{soCau}</span>
                <button aria-pressed={traLoiCau?.danhDau ?? false} className={`pt-flag ${traLoiCau?.danhDau ? "on" : ""}`} onClick={() => doiDanhDau(cauHienTai)} type="button">
                  <BieuTuong name="flag" size={15} /> {traLoiCau?.danhDau ? "Đã đánh dấu xem lại" : "Đánh dấu xem lại"}
                </button>
              </div>

              <h1 id="pt-noi-dung" ref={tieuDeCau} tabIndex={-1}><NoiDungCoHinh hinhAnh={cau.hinhAnh} noiDung={cau.noiDung} viTri="NOIDUNG" /></h1>

              <fieldset className="pt-answers">
                <legend className="sr-only">Chọn một phương án</legend>
                {cau.phuongAn.map((pa) => (
                  <label className={traLoiCau?.dapAnChon === pa.nhan ? "chon" : ""} key={pa.nhan}>
                    <input
                      checked={traLoiCau?.dapAnChon === pa.nhan}
                      name={`cau-${cauHienTai}`}
                      onChange={() => chonPhuongAn(cauHienTai, pa.nhan)}
                      type="radio"
                    />
                    <span className="pt-letter">{pa.nhan}</span>
                    <span className="pt-answer-text"><NoiDungCoHinh hinhAnh={cau.hinhAnh} noiDung={pa.noiDung} viTri={`DA${pa.nhan}`} /></span>
                    {traLoiCau?.dapAnChon === pa.nhan && <BieuTuong name="check" size={20} className="pt-picked" />}
                  </label>
                ))}
              </fieldset>
              <div className="pt-question-nav">
                <button className="button button-secondary" disabled={cauHienTai === 1} onClick={() => chuyenCau(cauHienTai - 1)} type="button">
                  <BieuTuong name="arrow-left" size={16} /> Câu trước
                </button>
                <button className="button button-primary" disabled={cauHienTai === soCau} onClick={() => chuyenCau(cauHienTai + 1)} type="button">
                  Câu tiếp <BieuTuong name="arrow-right" size={16} />
                </button>
              </div>
            </article>
          </main>

          <aside aria-label="Danh sách câu hỏi" className={hienDanhSach ? "pt-map open" : "pt-map"}>
            <div className="pt-map-head">
              <strong>Danh sách câu</strong>
              <span>Đã trả lời {soDaTraLoi}/{soCau}</span>
            </div>
            <div aria-hidden="true" className="pt-progress"><i style={{ width: `${soCau ? (soDaTraLoi / soCau) * 100 : 0}%` }} /></div>
            {hienDanhSach && <>
              <div className="pt-key">
                <span><BieuTuong name="check" size={15} />Đã làm</span>
                <span><BieuTuong name="flag" size={13} />Xem lại ({soDanhDau})</span>
                <span><i />Chưa làm ({soCau - soDaTraLoi})</span>
                <span><i className="pt-current" />Đang xem</span>
              </div>
              <BangCau cauHoi={bai.cauHoi} traLoi={traLoi} cauHienTai={cauHienTai} chon={chonTuBang} />
            </>}
            <div className="pt-map-actions">
              <button aria-controls={hienDanhSach ? "pt-bang-cau" : undefined} aria-expanded={hienDanhSach} className="button button-secondary button-lg" onClick={() => setHienDanhSach((hien) => !hien)} type="button">
                <BieuTuong name="grid" size={16} /> {hienDanhSach ? "Thu gọn" : "Danh sách câu"}
              </button>
              <button className="button button-primary button-lg" onClick={() => { setLoiNop(null); setXacNhanNop(true); }} type="button">
                <BieuTuong name="send" size={16} /> Nộp bài
              </button>
            </div>
          </aside>
        </div>
      )}

      {xacNhanNop && manHinh.loai === "lam_bai" && (
        <div className="pt-overlay" role="presentation">
          <div aria-labelledby="pt-nop-tieu-de" aria-describedby="pt-canh-bao" aria-modal="true" ref={tieuDiemHopThoai} className="pt-dialog" role="dialog">
            <h2 id="pt-nop-tieu-de">Xác nhận nộp bài</h2>
            <p id="pt-canh-bao">Sau khi nộp, bạn sẽ không thể sửa câu trả lời.</p>
            {!daDongBo && <div className="pt-dialog-error" role="status">{trangThai}. Còn thay đổi chưa được máy chủ xác nhận.</div>}
            {loiNop && <p className="pt-dialog-error" role="alert">{loiNop}</p>}
            <dl>
              <div><dt>Tổng số câu</dt><dd>{soCau}</dd></div>
              <div><dt>Đã trả lời</dt><dd>{soDaTraLoi}</dd></div>
              <div><dt>Chưa trả lời</dt><dd className={soCau - soDaTraLoi > 0 ? "canh-bao" : ""}>{soCau - soDaTraLoi}</dd></div>
              <div><dt>Đánh dấu xem lại</dt><dd>{soDanhDau}</dd></div>
              <div><dt>Thời gian còn lại</dt><dd>{dinhDangThoiGian(conLaiGiay)}</dd></div>
            </dl>
            <div className="pt-dialog-actions">
              <button data-focus="" className="button button-secondary" disabled={dangNop} onClick={() => setXacNhanNop(false)} type="button">Quay lại làm bài</button>
              <button className="button button-primary" disabled={dangNop} onClick={() => void nopBai()} type="button">{dangNop ? "Đang nộp…" : "Xác nhận nộp bài"}</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
