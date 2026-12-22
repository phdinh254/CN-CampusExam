import type { ImgHTMLAttributes } from "react";

/**
 * Logo dự án: logo Trường Đại học Trà Vinh (public/logo-tvu.png, thu nhỏ từ tai-nguyen-goc/logoTVU.png).
 * Ảnh trang trí, tên CampusExam đặt cạnh logo nên để alt rỗng.
 */
type LogoProps = Omit<ImgHTMLAttributes<HTMLImageElement>, "src" | "alt" | "width" | "height"> & { size?: number };

export function LogoCampusExam({ size = 36, className, ...props }: LogoProps) {
  return (
    <img
      alt=""
      aria-hidden="true"
      className={className ? `ce-logo ${className}` : "ce-logo"}
      decoding="async"
      draggable={false}
      height={size}
      src="/logo-tvu.png"
      width={size}
      {...props}
    />
  );
}
