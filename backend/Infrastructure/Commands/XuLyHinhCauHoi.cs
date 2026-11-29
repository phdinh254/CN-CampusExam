using CampusExam.Application.CauHoi;
using CampusExam.Application.Common;
using CampusExam.Domain.Entities;

namespace CampusExam.Infrastructure.Commands;

/// <summary>Ảnh mới đã nhận dạng, đã cấp vị trí, thứ tự và storage key; chưa ghi file.</summary>
internal sealed record AnhMoiCanLuu(string ViTri, short ThuTu, string TenFile, string MimeType, string StorageKey, TepHinhMoi Tep);

/// <param name="Chu">Chữ của nội dung và 4 phương án sau khi viết lại ký hiệu, theo thứ tự <see cref="KyHieuHinh.ViTri"/>.</param>
/// <param name="AnhCuBo">Ảnh cũ của câu không còn ký hiệu nào trỏ tới.</param>
internal sealed record KeHoachHinh(string[] Chu, IReadOnlyList<AnhMoiCanLuu> AnhMoi, IReadOnlyList<TaiNguyenCauHoi> AnhCuBo);

/// <summary>
/// Đối chiếu ký hiệu <c>{{media:...}}</c> trong chữ với ảnh cũ của câu và ảnh mới gửi kèm.
/// Ảnh cũ giữ nguyên THUTU; ảnh mới nhận THUTU = lớn nhất của vị trí + 1 theo thứ tự xuất hiện.
/// </summary>
internal static class XuLyHinhCauHoi
{
    private static readonly (string Truong, int DoDaiToiDa)[] O =
    [
        ("noiDung", 4000), ("phuongAnA", 1000), ("phuongAnB", 1000), ("phuongAnC", 1000), ("phuongAnD", 1000)
    ];

    /// <summary>Kiểm tra số lượng, kích thước và định dạng (theo byte đầu); trả MIME của từng tệp.</summary>
    public static async Task<KetQua<string[]>> NhanDangAsync(IReadOnlyList<TepHinhMoi> hinhMoi, CancellationToken cancellationToken)
    {
        if (hinhMoi.Count > NhanDangAnh.SoAnhMoiToiDa)
        {
            return LoiTep($"Mỗi lần lưu chỉ thêm tối đa {NhanDangAnh.SoAnhMoiToiDa} ảnh mới.");
        }

        var mime = new string[hinhMoi.Count];
        var dau = new byte[NhanDangAnh.SoByteDau];
        for (var i = 0; i < hinhMoi.Count; i++)
        {
            var tep = hinhMoi[i];
            if (tep.KichThuoc == 0 || tep.KichThuoc > NhanDangAnh.KichThuocToiDa)
            {
                return LoiTep($"Ảnh \"{tep.TenFile}\" phải lớn hơn 0 và không quá 5 MB.");
            }

            await using var stream = tep.MoDoc();
            var soByte = await stream.ReadAtLeastAsync(dau, dau.Length, throwOnEndOfStream: false, cancellationToken);
            var loai = NhanDangAnh.DoanMime(dau.AsSpan(0, soByte));
            if (loai is null)
            {
                return LoiTep($"Ảnh \"{tep.TenFile}\" không phải PNG, JPEG, GIF hoặc WebP.");
            }

            mime[i] = loai;
        }

        return KetQua<string[]>.Ok(mime);
    }

    public static KetQua<KeHoachHinh> LapKeHoach(
        NoiDungCauHoiCommand command,
        IReadOnlyList<TepHinhMoi> hinhMoi,
        IReadOnlyList<string> mimeMoi,
        IReadOnlyList<TaiNguyenCauHoi> anhCu,
        DateTime bayGio)
    {
        string[] chuGoc = [command.NoiDung.Trim(), command.PhuongAnA.Trim(), command.PhuongAnB.Trim(), command.PhuongAnC.Trim(), command.PhuongAnD.Trim()];
        var cuDaDung = new HashSet<(string, short)>();
        var moiDaDung = new HashSet<int>();
        var anhMoi = new List<AnhMoiCanLuu>();
        var chu = new string[chuGoc.Length];

        for (var i = 0; i < chuGoc.Length; i++)
        {
            var viTri = KyHieuHinh.ViTri[i];
            var truong = O[i].Truong;
            var kyHieu = KyHieuHinh.Quet(chuGoc[i]);
            if (kyHieu is null)
            {
                return LoiKyHieu(truong, "Có ký hiệu ảnh sai dạng.");
            }

            var thuTuKe = (short)(anhCu.Where(x => x.ViTri == viTri).Select(x => (int)x.ThuTu).DefaultIfEmpty(0).Max() + 1);
            var moiSangThuTu = new Dictionary<int, int>();
            foreach (var kh in kyHieu)
            {
                if (kh.Loai == KyHieuHinh.LoaiMoi)
                {
                    if (kh.So > hinhMoi.Count || !moiDaDung.Add(kh.So))
                    {
                        return LoiKyHieu(truong, "Ký hiệu ảnh mới không khớp tệp gửi kèm.");
                    }

                    var tep = hinhMoi[kh.So - 1];
                    var mime = mimeMoi[kh.So - 1];
                    moiSangThuTu[kh.So] = thuTuKe;
                    anhMoi.Add(new AnhMoiCanLuu(
                        viTri,
                        thuTuKe,
                        Cat(Path.GetFileName(tep.TenFile), 255),
                        mime,
                        $"cau-hoi/{bayGio:yyyy}/{bayGio:MM}/{Guid.NewGuid():N}{NhanDangAnh.DuoiFile(mime)}",
                        tep));
                    thuTuKe++;
                    continue;
                }

                var thuTu = (short)Math.Min(kh.So, short.MaxValue);
                if (kh.Loai != viTri || !anhCu.Any(x => x.ViTri == viTri && x.ThuTu == thuTu) || !cuDaDung.Add((viTri, thuTu)))
                {
                    return LoiKyHieu(truong, "Ký hiệu ảnh không thuộc ô này hoặc bị lặp.");
                }
            }

            chu[i] = KyHieuHinh.VietLai(chuGoc[i], moiSangThuTu, viTri);
            if (chu[i].Length > O[i].DoDaiToiDa)
            {
                return new LoiNghiepVu(LoaiLoi.KhongHopLe, MaLoi.ValidationFailed, "Dữ liệu không hợp lệ",
                    $"Không được vượt quá {O[i].DoDaiToiDa} ký tự.", truong);
            }
        }

        if (moiDaDung.Count != hinhMoi.Count)
        {
            return LoiKyHieu("hinhMoi", "Có ảnh gửi kèm không được chèn vào ô nào.");
        }

        var anhCuBo = anhCu.Where(x => !cuDaDung.Contains((x.ViTri, x.ThuTu))).ToList();
        return KetQua<KeHoachHinh>.Ok(new KeHoachHinh(chu, anhMoi, anhCuBo));
    }

    public static TaiNguyenCauHoi TaoDong(AnhMoiCanLuu anh, int maCH, DateTime bayGio) => new()
    {
        MaCH = maCH,
        ViTri = anh.ViTri,
        ThuTu = anh.ThuTu,
        TenFile = anh.TenFile,
        StorageKey = anh.StorageKey,
        MimeType = anh.MimeType,
        NgayTao = bayGio
    };

    private static string Cat(string giaTri, int doDai) =>
        string.IsNullOrWhiteSpace(giaTri) ? "hinh" : giaTri.Length <= doDai ? giaTri : giaTri[..doDai];

    private static LoiNghiepVu LoiTep(string chiTiet) =>
        new(LoaiLoi.KhongHopLe, MaLoi.QuestionImageInvalid, "Ảnh không hợp lệ", chiTiet, "hinhMoi");

    private static LoiNghiepVu LoiKyHieu(string truong, string chiTiet) =>
        new(LoaiLoi.KhongHopLe, MaLoi.QuestionImageMarkerInvalid, "Ký hiệu ảnh không hợp lệ", chiTiet, truong);
}
