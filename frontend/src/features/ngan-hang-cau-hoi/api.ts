import { khachHttp } from "../../services/khachHttp";
import type {
  CauHoiChiTiet,
  CauHoiTomTat,
  SuaCauHoiRequest,
  TaoCauHoiRequest,
  ThongKeCauHoi,
  TrangDuLieu,
  TrangThaiSuDung,
  TruyVanCauHoi,
} from "../../types/api";

function formCauHoi(body: TaoCauHoiRequest | SuaCauHoiRequest, hinhMoi: File[]): FormData {
  const form = new FormData();
  form.append("duLieu", JSON.stringify(body));
  for (const file of hinhMoi) form.append("hinhMoi", file);
  return form;
}

export const cauHoiApi = {
  danhSach: (truyVan: TruyVanCauHoi, signal?: AbortSignal) =>
    khachHttp.get<TrangDuLieu<CauHoiTomTat>>("/cau-hoi", { query: truyVan, signal }),

  thongKe: (signal?: AbortSignal) => khachHttp.get<ThongKeCauHoi>("/cau-hoi/thong-ke", { signal }),

  chiTiet: (maCH: number, signal?: AbortSignal) => khachHttp.get<CauHoiChiTiet>(`/cau-hoi/${maCH}`, { signal }),

  /** Ảnh mới chèn vào chữ bằng `{{media:moi:K}}`, K đếm từ 1 theo thứ tự trong `hinhMoi`. */
  tao: (body: TaoCauHoiRequest, hinhMoi: File[]) => khachHttp.post<CauHoiChiTiet>("/cau-hoi", formCauHoi(body, hinhMoi)),

  /** Lệch `phienBan` trả lỗi `CONCURRENCY_CONFLICT`. Ảnh cũ không còn ký hiệu trong chữ bị xóa. */
  sua: (maCH: number, body: SuaCauHoiRequest, hinhMoi: File[]) =>
    khachHttp.put<CauHoiChiTiet>(`/cau-hoi/${maCH}`, formCauHoi(body, hinhMoi)),

  doiTrangThai: (maCH: number, trangThai: TrangThaiSuDung) =>
    khachHttp.patch<CauHoiChiTiet>(`/cau-hoi/${maCH}/trang-thai`, { trangThai }),

  /** Chỉ xóa được câu chưa nằm trong đề; ngược lại lỗi `QUESTION_IN_USE`. */
  xoa: (maCH: number) => khachHttp.delete<void>(`/cau-hoi/${maCH}`),
};
