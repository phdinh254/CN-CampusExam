import { Suspense } from "react";
import { Outlet } from "react-router-dom";

import { MenuTaiKhoan } from "../components/MenuTaiKhoan";
import { ThanhDieuHuong, type PhanTuDieuHuong } from "../components/ThanhDieuHuong";
import { useXacThuc, useTaiKhoan } from "../features/xac-thuc/NhaCungCapXacThuc";
import { chuCaiDau, DUONG_DAN_DOI_MAT_KHAU } from "../features/xac-thuc/tienIchXacThuc";
import "../styles/cong-thi-sinh.css";

// Nhóm theo quy trình nghiệp vụ: câu hỏi → đề thi → kỳ thi → kết quả.
const menuQuanTri: PhanTuDieuHuong[] = [
  { nhan: "Tổng quan", to: "/quan-tri", end: true },
  {
    nhan: "Ngân hàng câu hỏi",
    muc: [
      { nhan: "Danh mục KQHT", to: "/quan-tri/ket-qua-hoc-tap" },
      { nhan: "Danh sách câu hỏi", to: "/quan-tri/cau-hoi" },
    ],
  },
  {
    nhan: "Xây dựng đề thi",
    muc: [
      { nhan: "Ma trận đề", to: "/quan-tri/ma-tran-de" },
      { nhan: "Sinh đề thi", to: "/quan-tri/sinh-de" },
      { nhan: "Danh sách đề thi", to: "/quan-tri/de-thi" },
    ],
  },
  {
    nhan: "Tổ chức kỳ thi",
    muc: [
      { nhan: "Quản lý kỳ thi", to: "/quan-tri/ky-thi" },
      { nhan: "Gán đề và thí sinh", to: "/quan-tri/phan-cong-thi" },
      { nhan: "Theo dõi thi", to: "/quan-tri/theo-doi-thi" },
    ],
  },
  {
    nhan: "Quản lý và báo cáo",
    muc: [
      { nhan: "Thí sinh", to: "/quan-tri/thi-sinh" },
      { nhan: "Báo cáo kết quả", to: "/quan-tri/bao-cao" },
    ],
  },
];

export default function BoCucQuanTri() {
  const taiKhoan = useTaiKhoan();
  const { dangXuat } = useXacThuc();

  return (
    <div className="admin-shell">
      <ThanhDieuHuong
        kieu="quan-tri"
        nhanVung="Điều hướng quản trị"
        phanTu={menuQuanTri}
        taiKhoan={(
          <MenuTaiKhoan
            chuCai={chuCaiDau(taiKhoan.hoTen)}
            hoTen={taiKhoan.hoTen}
            muc={[{ to: DUONG_DAN_DOI_MAT_KHAU, nhan: "Đổi mật khẩu", icon: "lock" }]}
            nhanNgan="Quản trị viên"
            onDangXuat={() => void dangXuat()}
          />
        )}
        trangChu="/quan-tri"
      />
      <main className="admin-content" id="noi-dung" tabIndex={-1}><Suspense fallback={<div className="ce-loading" role="status">Đang tải…</div>}><Outlet /></Suspense></main>
    </div>
  );
}
