using CampusExam.Domain.Rules;

namespace CampusExam.Domain.Entities;

public class ThiSinh
{
    public const short GioiTinhNu = 0;
    public const short GioiTinhNam = 1;

    /// <summary>Mã số thí sinh, đồng thời là tên đăng nhập.</summary>
    public string Msts { get; set; } = string.Empty;

    public int MaTK { get; set; }

    /// <summary>NULL khi thêm thủ công.</summary>
    public int? MaLanImport { get; set; }

    public string HoTen { get; set; } = string.Empty;

    public DateOnly NgaySinh { get; set; }

    public short? GioiTinh { get; set; }

    public string? Lop { get; set; }

    public string? NoiSinh { get; set; }

    public string? Cccd { get; set; }

    public string? Email { get; set; }

    public string? DiaChi { get; set; }

    public string? Truong { get; set; }

    public string? Khoa { get; set; }

    public string? BoMon { get; set; }

    public string? Nganh { get; set; }

    /// <summary>Thông tin hồ sơ từ tệp nhập; vị trí thi thật vẫn là số máy khi phân công.</summary>
    public string? PhongThi { get; set; }

    /// <summary>Thông tin hồ sơ từ tệp nhập; một kỳ thi vẫn là một ca.</summary>
    public string? Ca { get; set; }

    public DateTime NgayTao { get; set; }

    /// <summary>Mật khẩu mặc định khi tạo hoặc cấp lại tài khoản.</summary>
    public string MatKhauMacDinh => ChinhSachMatKhau.MatKhauMacDinh(NgaySinh);
}
