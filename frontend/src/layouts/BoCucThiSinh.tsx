import { Suspense } from "react";
import { Outlet } from "react-router-dom";

import { MenuTaiKhoan } from "../components/MenuTaiKhoan";
import { ThanhDieuHuong, type PhanTuDieuHuong } from "../components/ThanhDieuHuong";
import { useXacThuc, useTaiKhoan } from "../features/xac-thuc/NhaCungCapXacThuc";
import { chuCaiDau, DUONG_DAN_DOI_MAT_KHAU } from "../features/xac-thuc/tienIchXacThuc";
import "../styles/cong-thi-sinh.css";

/**
 * Menu cổng thí sinh: Trang chủ · Thi trực tuyến. Tài khoản cá nhân mở từ menu avatar trên header. Chi tiết kỳ thi và xác nhận
 * dự thi mở từ danh sách kỳ thi được phân công, không có mục menu riêng (tienTo giữ nhóm sáng ở các trang đó).
 */
const menuThiSinh: PhanTuDieuHuong[] = [
  { nhan: "Trang chủ", to: "/thi-sinh", end: true },
  {
    nhan: "Thi trực tuyến",
    tienTo: "/thi-sinh/thi",
    muc: [
      { nhan: "Tham gia thi", to: "/thi-sinh/thi/tham-gia" },
      { nhan: "Kết quả thi", to: "/thi-sinh/thi/ket-qua" },
      { nhan: "Lịch sử thi", to: "/thi-sinh/thi/lich-su" },
    ],
  },
  { nhan: "Tài khoản cá nhân", to: "/thi-sinh/tai-khoan" },
];

export default function BoCucThiSinh() {
  const taiKhoan = useTaiKhoan();
  const { dangXuat } = useXacThuc();

  return (
    <div className="student-shell">
      <ThanhDieuHuong
        kieu="thi-sinh"
        nhanVung="Điều hướng thí sinh"
        phanTu={menuThiSinh}
        taiKhoan={(
          <MenuTaiKhoan
            chuCai={chuCaiDau(taiKhoan.hoTen)}
            hoTen={taiKhoan.hoTen}
            muc={[
              { to: "/thi-sinh/tai-khoan", nhan: "Thông tin tài khoản", icon: "users" },
              { to: DUONG_DAN_DOI_MAT_KHAU, nhan: "Đổi mật khẩu", icon: "lock" },
            ]}
            nhanNgan={taiKhoan.msts ?? ""}
            thongTin={[{ nhan: "Mã số thí sinh", giaTri: taiKhoan.msts ?? "", icon: "id-card" }]}
            onDangXuat={() => void dangXuat()}
          />
        )}
        trangChu="/thi-sinh"
      />
      <main className="student-content" id="noi-dung" tabIndex={-1}><Suspense fallback={<div className="ce-loading" role="status">Đang tải…</div>}><Outlet /></Suspense></main>
    </div>
  );
}
