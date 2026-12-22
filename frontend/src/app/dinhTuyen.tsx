import { lazy } from "react";
import { createBrowserRouter, Navigate } from "react-router-dom";

import TrangDangNhap from "../features/xac-thuc/TrangDangNhap";
import YeuCauVaiTro, { ChuyenVeTrangChu } from "../features/xac-thuc/YeuCauVaiTro";
import BoCucQuanTri from "../layouts/BoCucQuanTri";
import BoCucPhongThi from "../layouts/BoCucPhongThi";
import BoCucThiSinh from "../layouts/BoCucThiSinh";
import { useTaiKhoan } from "../features/xac-thuc/NhaCungCapXacThuc";

const TongQuanQuanTri = lazy(() => import("../features/quan-tri/TongQuanQuanTri"));
const TrangKyThi = lazy(() => import("../features/ky-thi/TrangKyThi"));
const TrangGanDeThiSinh = lazy(() => import("../features/ky-thi/TrangGanDeThiSinh"));
const TrangTheoDoiThi = lazy(() => import("../features/ky-thi/TrangTheoDoiThi"));
const TrangNganHangCauHoi = lazy(() => import("../features/ngan-hang-cau-hoi/TrangNganHangCauHoi"));
const TrangQuanLyThiSinh = lazy(() => import("../features/thi-sinh/TrangQuanLyThiSinh"));
const TrangNhapThiSinh = lazy(() => import("../features/thi-sinh/TrangNhapThiSinh"));
const TrangKetQuaHocTap = lazy(() => import("../features/ket-qua-hoc-tap/TrangKetQuaHocTap"));
const TrangNhapCauHoi = lazy(() => import("../features/ngan-hang-cau-hoi/TrangNhapCauHoi"));
const TrangMaTranDe = lazy(() => import("../features/ma-tran-de/TrangMaTranDe"));
const TrangSoanMaTran = lazy(() => import("../features/ma-tran-de/TrangSoanMaTran"));
const TrangSinhDe = lazy(() => import("../features/de-thi/TrangSinhDe"));
const TrangDanhSachDe = lazy(() => import("../features/de-thi/TrangDanhSachDe"));
const TrangXemDe = lazy(() => import("../features/de-thi/TrangXemDe"));
const TrangBaoCaoKetQua = lazy(() => import("../features/bao-cao/TrangBaoCaoKetQua"));
const TrangDoiMatKhau = lazy(() => import("../features/xac-thuc/TrangDoiMatKhau"));
const TrangLamBai = lazy(() => import("../features/phong-thi/TrangLamBai"));
const TrangTaiKhoan = lazy(() => import("../features/cong-thi-sinh/TrangTaiKhoan"));
const TongQuanThiSinh = lazy(() => import("../features/cong-thi-sinh/TongQuanThiSinh"));
const TrangChiTietKyThi = lazy(() => import("../features/cong-thi-sinh/TrangThiTrucTuyen").then((m) => ({ default: m.TrangChiTietKyThi })));
const TrangKetQuaThi = lazy(() => import("../features/cong-thi-sinh/TrangThiTrucTuyen").then((m) => ({ default: m.TrangKetQuaThi })));
const TrangLichSuThi = lazy(() => import("../features/cong-thi-sinh/TrangThiTrucTuyen").then((m) => ({ default: m.TrangLichSuThi })));
const TrangVaoThi = lazy(() => import("../features/cong-thi-sinh/TrangThiTrucTuyen").then((m) => ({ default: m.TrangVaoThi })));

/** Trang dùng chung cho hai vai trò (đổi mật khẩu) nằm trong khung giao diện của vai trò đang đăng nhập. */
function BoCucTheoVaiTro() {
  return useTaiKhoan().vaiTro === "ADMIN" ? <BoCucQuanTri /> : <BoCucThiSinh />;
}

export const boDinhTuyen = createBrowserRouter([
  { path: "/", element: <ChuyenVeTrangChu /> },
  { path: "/dang-nhap", element: <TrangDangNhap /> },
  {
    element: <YeuCauVaiTro />,
    children: [{ path: "/doi-mat-khau", element: <BoCucTheoVaiTro />, children: [{ index: true, element: <TrangDoiMatKhau /> }] }],
  },
  {
    element: <YeuCauVaiTro vaiTro="ADMIN" />,
    children: [
      {
        path: "/quan-tri",
        element: <BoCucQuanTri />,
        children: [
          { index: true, element: <TongQuanQuanTri /> },
          { path: "ket-qua-hoc-tap", element: <TrangKetQuaHocTap /> },
          { path: "cau-hoi", element: <TrangNganHangCauHoi /> },
          { path: "cau-hoi/nhap", element: <TrangNhapCauHoi /> },
          { path: "ma-tran-de", element: <TrangMaTranDe /> },
          { path: "ma-tran-de/moi", element: <TrangSoanMaTran /> },
          { path: "ma-tran-de/:maMT", element: <TrangSoanMaTran /> },
          { path: "sinh-de", element: <TrangSinhDe /> },
          { path: "de-thi", element: <TrangDanhSachDe /> },
          { path: "de-thi/:maDe", element: <TrangXemDe /> },
          { path: "ky-thi", element: <TrangKyThi /> },
          { path: "phan-cong-thi", element: <TrangGanDeThiSinh /> },
          { path: "theo-doi-thi", element: <TrangTheoDoiThi /> },
          { path: "thi-sinh", element: <TrangQuanLyThiSinh /> },
          { path: "thi-sinh/nhap", element: <TrangNhapThiSinh /> },
          { path: "bao-cao", element: <TrangBaoCaoKetQua /> },
          { path: "*", element: <Navigate to="/quan-tri" replace /> },
        ],
      },
    ],
  },
  {
    element: <YeuCauVaiTro vaiTro="THISINH" />,
    children: [
      {
        path: "/thi-sinh",
        element: <BoCucThiSinh />,
        children: [
          { index: true, element: <TongQuanThiSinh /> },
          { path: "thi", element: <Navigate to="/thi-sinh/thi/tham-gia" replace /> },
          { path: "thi/tham-gia", element: <TrangVaoThi /> },
          { path: "thi/ket-qua", element: <TrangKetQuaThi /> },
          { path: "thi/lich-su", element: <TrangLichSuThi /> },
          { path: "thi/:maKT", element: <TrangChiTietKyThi /> },
          { path: "tai-khoan", element: <TrangTaiKhoan /> },
          { path: "*", element: <Navigate to="/thi-sinh" replace /> },
        ],
      },
      {
        path: "/phong-thi",
        element: <BoCucPhongThi />,
        children: [{ index: true, element: <TrangLamBai /> }],
      },
    ],
  },
  { path: "*", element: <ChuyenVeTrangChu /> },
]);
