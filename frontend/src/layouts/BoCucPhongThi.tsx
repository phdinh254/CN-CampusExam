import { Suspense } from "react";
import { Outlet } from "react-router-dom";

import "../styles/phong-thi.css";

/**
 * Phòng thi là một không gian riêng: không có menu, liên kết hay thông báo của cổng thí sinh,
 * để thí sinh chỉ tập trung vào bài làm.
 */
export default function BoCucPhongThi() {
  return (
    <div className="pt">
      <Suspense fallback={<div className="ce-loading" role="status">Đang tải…</div>}><Outlet /></Suspense>
    </div>
  );
}
