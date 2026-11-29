import type { ViTriHinhAnh } from "../../types/api";

/** Cùng giới hạn với backend (`NhanDangAnh`). */
export const LOAI_ANH = ["image/png", "image/jpeg", "image/gif", "image/webp"];
export const ANH_TOI_DA_BYTE = 5 * 1024 * 1024;
export const SO_ANH_MOI_TOI_DA = 20;

export type KhoaO = "noiDung" | "phuongAnA" | "phuongAnB" | "phuongAnC" | "phuongAnD";

export const CAC_O: KhoaO[] = ["noiDung", "phuongAnA", "phuongAnB", "phuongAnC", "phuongAnD"];

export const VI_TRI_CUA_O: Record<KhoaO, ViTriHinhAnh> = {
  noiDung: "NOIDUNG",
  phuongAnA: "DAA",
  phuongAnB: "DAB",
  phuongAnC: "DAC",
  phuongAnD: "DAD",
};

/** Ảnh mới chọn trong form, chưa gửi; `k` là số trong ký hiệu `{{media:moi:k}}`. */
export type HinhMoiTam = { k: number; file: File; url: string };

export type KyHieuTrongChu =
  | { kyHieu: string; loai: "cu"; thuTu: number }
  | { kyHieu: string; loai: "moi"; k: number };

const MAU_KY_HIEU = /\{\{media:(NOIDUNG|DAA|DAB|DAC|DAD|moi):([1-9][0-9]*)\}\}/g;

export function kyHieuMoi(k: number): string {
  return `{{media:moi:${k}}}`;
}

/** Ký hiệu ảnh của một ô theo thứ tự xuất hiện: ảnh cũ đúng vị trí của ô và ảnh mới. */
export function kyHieuTrongChu(chu: string, viTri: ViTriHinhAnh): KyHieuTrongChu[] {
  const ketQua: KyHieuTrongChu[] = [];
  for (const khop of chu.matchAll(MAU_KY_HIEU)) {
    const so = Number(khop[2]);
    if (khop[1] === "moi") ketQua.push({ kyHieu: khop[0], loai: "moi", k: so });
    else if (khop[1] === viTri) ketQua.push({ kyHieu: khop[0], loai: "cu", thuTu: so });
  }
  return ketQua;
}

/** Số ảnh mới đang được chèn trong chữ (ảnh đã gỡ không tính). */
export function soAnhMoiDangDung(o: Record<KhoaO, string>): number {
  return new Set(CAC_O.flatMap((khoa) => kyHieuTrongChu(o[khoa], VI_TRI_CUA_O[khoa]).flatMap((kh) => (kh.loai === "moi" ? [kh.k] : [])))).size;
}

/** Chèn ký hiệu tại con trỏ; chưa đặt con trỏ thì nối cuối, cách chữ trước một khoảng trắng. */
export function chenTaiConTro(chu: string, viTriConTro: number | null, kyHieu: string): string {
  if (viTriConTro === null) return chu === "" || /\s$/.test(chu) ? chu + kyHieu : `${chu} ${kyHieu}`;
  const viTri = Math.min(Math.max(viTriConTro, 0), chu.length);
  return chu.slice(0, viTri) + kyHieu + chu.slice(viTri);
}

/** Gỡ mọi lần xuất hiện của ký hiệu, kèm một khoảng trắng đứng trước nó (do lúc chèn thêm vào). */
export function goKyHieu(chu: string, kyHieu: string): string {
  return chu.replaceAll(` ${kyHieu}`, "").replaceAll(kyHieu, "");
}

/**
 * Đánh lại ký hiệu ảnh mới thành 1..n theo thứ tự xuất hiện (nội dung, A, B, C, D) và trả các tệp
 * đúng thứ tự đó; ảnh đã gỡ khỏi chữ không được gửi.
 */
export function chuanBiGui(o: Record<KhoaO, string>, hinhMoi: Map<number, HinhMoiTam>): { chu: Record<KhoaO, string>; tep: File[] } {
  const tep: File[] = [];
  const soMoi = new Map<number, number>();
  const chu = { ...o };
  for (const khoa of CAC_O) {
    chu[khoa] = o[khoa].replace(/\{\{media:moi:([1-9][0-9]*)\}\}/g, (kyHieu, so: string) => {
      const k = Number(so);
      const hinh = hinhMoi.get(k);
      if (!hinh) return kyHieu; // không có tệp: để backend báo lỗi ký hiệu
      if (!soMoi.has(k)) {
        tep.push(hinh.file);
        soMoi.set(k, tep.length);
      }
      return kyHieuMoi(soMoi.get(k)!);
    });
  }
  return { chu, tep };
}

/** Thông báo lỗi khi chọn tệp; null nếu hợp lệ. */
export function loiTepAnh(file: File, soDangDung: number): string | null {
  if (!LOAI_ANH.includes(file.type)) return `"${file.name}" không phải ảnh PNG, JPEG, GIF hoặc WebP.`;
  if (file.size === 0 || file.size > ANH_TOI_DA_BYTE) return `"${file.name}" phải nhỏ hơn 5 MB.`;
  if (soDangDung >= SO_ANH_MOI_TOI_DA) return `Mỗi lần lưu chỉ thêm tối đa ${SO_ANH_MOI_TOI_DA} ảnh mới.`;
  return null;
}
