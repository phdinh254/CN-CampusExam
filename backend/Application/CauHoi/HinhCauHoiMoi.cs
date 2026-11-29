using System.Text.RegularExpressions;

namespace CampusExam.Application.CauHoi;

/// <summary>Ảnh mới gửi kèm form thêm/sửa câu hỏi; <paramref name="MoDoc"/> mở luồng đọc nội dung.</summary>
public sealed record TepHinhMoi(string TenFile, long KichThuoc, Func<Stream> MoDoc);

/// <summary>Nhận dạng ảnh theo byte đầu tệp, không tin Content-Type hay đuôi tên.</summary>
public static class NhanDangAnh
{
    public const long KichThuocToiDa = 5 * 1024 * 1024;

    public const int SoAnhMoiToiDa = 20;

    /// <summary>Số byte đầu cần đọc để nhận dạng.</summary>
    public const int SoByteDau = 12;

    /// <summary>PNG, JPEG, GIF, WebP; định dạng khác (kể cả SVG/HTML giả ảnh) trả null.</summary>
    public static string? DoanMime(ReadOnlySpan<byte> dau)
    {
        if (dau.StartsWith((ReadOnlySpan<byte>)[0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]))
        {
            return "image/png";
        }

        if (dau.StartsWith((ReadOnlySpan<byte>)[0xFF, 0xD8, 0xFF]))
        {
            return "image/jpeg";
        }

        if (dau.StartsWith("GIF87a"u8) || dau.StartsWith("GIF89a"u8))
        {
            return "image/gif";
        }

        if (dau.Length >= 12 && dau.StartsWith("RIFF"u8) && dau[8..12].SequenceEqual("WEBP"u8))
        {
            return "image/webp";
        }

        return null;
    }

    public static string DuoiFile(string mime) => mime switch
    {
        "image/png" => ".png",
        "image/jpeg" => ".jpg",
        "image/gif" => ".gif",
        "image/webp" => ".webp",
        _ => throw new ArgumentOutOfRangeException(nameof(mime), mime, "Định dạng ảnh không hỗ trợ.")
    };
}

/// <summary>Một ký hiệu chèn ảnh trong chữ: <c>{{media:VITRI:THUTU}}</c> hoặc ảnh mới <c>{{media:moi:K}}</c>.</summary>
/// <param name="Loai">NOIDUNG, DAA, DAB, DAC, DAD hoặc "moi".</param>
public sealed record KyHieu(int ViTriTrongChu, int DoDai, string Loai, int So);

public static partial class KyHieuHinh
{
    public const string LoaiMoi = "moi";

    public static readonly string[] ViTri = ["NOIDUNG", "DAA", "DAB", "DAC", "DAD"];

    /// <summary>Các ký hiệu theo thứ tự xuất hiện; null khi có ký hiệu <c>{{media:...}}</c> sai dạng.</summary>
    public static IReadOnlyList<KyHieu>? Quet(string chu)
    {
        var ketQua = new List<KyHieu>();
        foreach (Match khop in MauKyHieu().Matches(chu))
        {
            var dung = MauNoiDung().Match(khop.Groups[1].Value);
            if (!dung.Success || !int.TryParse(dung.Groups[2].Value, out var so))
            {
                return null;
            }

            ketQua.Add(new KyHieu(khop.Index, khop.Length, dung.Groups[1].Value, so));
        }

        return ketQua;
    }

    /// <summary>Thay <c>{{media:moi:K}}</c> bằng <c>{{media:viTri:THUTU}}</c> theo bảng K → THUTU.</summary>
    public static string VietLai(string chu, IReadOnlyDictionary<int, int> moiSangThuTu, string viTri) =>
        MauKyHieuMoi().Replace(chu, khop =>
            moiSangThuTu.TryGetValue(int.Parse(khop.Groups[1].Value), out var thuTu)
                ? $"{{{{media:{viTri}:{thuTu}}}}}"
                : khop.Value);

    [GeneratedRegex(@"\{\{media:([^{}]*)\}\}")]
    private static partial Regex MauKyHieu();

    [GeneratedRegex(@"^(NOIDUNG|DAA|DAB|DAC|DAD|moi):([1-9][0-9]{0,8})$")]
    private static partial Regex MauNoiDung();

    [GeneratedRegex(@"\{\{media:moi:([1-9][0-9]{0,8})\}\}")]
    private static partial Regex MauKyHieuMoi();
}
