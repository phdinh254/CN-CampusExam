using System.ComponentModel.DataAnnotations;
using System.Text.Json;
using CampusExam.Api.Authorization;
using CampusExam.Api.Common;
using CampusExam.Application.CauHoi;
using CampusExam.Application.Common;
using CampusExam.Application.Common.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CampusExam.Api.Controllers;

/// <summary>Ngân hàng câu hỏi cho quản trị viên.</summary>
[ApiController]
[Authorize(Policy = ChinhSachQuyen.AdminOnly)]
[Route("api/cau-hoi")]
public class CauHoiController(
    ITruyXuatCauHoi cauHoiQuery,
    IDichVuLenhCauHoi cauHoiCommandService,
    ILuuTruTep fileStorage) : ControllerBase
{
    /// <summary>20 ảnh × 5 MB cộng phần chữ.</summary>
    private const long KichThuocRequestToiDa = 110 * 1024 * 1024;

    private static readonly JsonSerializerOptions TuyChonJson = new(JsonSerializerDefaults.Web);

    /// <summary>
    /// Ảnh trong nội dung/phương án. Key lưu trữ bất biến nên cache được; CSP sandbox + nosniff để
    /// tệp SVG/HTML giả dạng ảnh không chạy được script nếu mở trực tiếp.
    /// </summary>
    [HttpGet("{maCH:int}/hinh-anh/{maTN:int}")]
    [ProducesResponseType<FileStreamResult>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetHinhAnh(int maCH, int maTN, CancellationToken cancellationToken)
    {
        var hinh = await cauHoiQuery.GetHinhAnhAsync(maCH, maTN, cancellationToken);
        var stream = hinh is null ? null : await fileStorage.OpenReadAsync(hinh.StorageKey, cancellationToken);
        if (hinh is null || stream is null)
        {
            return NotFound(LoiApi.Create(HttpContext, StatusCodes.Status404NotFound, "Không tìm thấy hình",
                MaLoi.QuestionMediaNotFound, $"Câu hỏi {maCH} không có hình {maTN}."));
        }

        Response.Headers.CacheControl = "private, max-age=86400, immutable";
        Response.Headers.XContentTypeOptions = "nosniff";
        Response.Headers.ContentSecurityPolicy = "default-src 'none'; sandbox";
        return File(stream, hinh.MimeType);
    }

    [HttpGet]
    [ProducesResponseType<TrangDuLieu<CauHoiTomTatDto>>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<TrangDuLieu<CauHoiTomTatDto>>> GetPage(
        [FromQuery] TruyVanCauHoi truyVan,
        CancellationToken cancellationToken)
    {
        return Ok(await cauHoiQuery.GetPageAsync(truyVan, cancellationToken));
    }

    [HttpGet("thong-ke")]
    [ProducesResponseType<ThongKeCauHoiDto>(StatusCodes.Status200OK)]
    public async Task<ActionResult<ThongKeCauHoiDto>> GetThongKe(CancellationToken cancellationToken)
    {
        return Ok(await cauHoiQuery.GetThongKeAsync(cancellationToken));
    }

    [HttpGet("{maCH:int}")]
    [ProducesResponseType<CauHoiChiTietDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<CauHoiChiTietDto>> GetById(int maCH, CancellationToken cancellationToken)
    {
        var cauHoi = await cauHoiQuery.GetByIdAsync(maCH, cancellationToken);
        if (cauHoi is null)
        {
            return NotFound(LoiApi.Create(
                HttpContext,
                StatusCodes.Status404NotFound,
                "Không tìm thấy câu hỏi",
                MaLoi.QuestionNotFound,
                $"Không tồn tại câu hỏi có mã {maCH}."));
        }

        return Ok(cauHoi);
    }

    /// <summary>
    /// Multipart: <c>duLieu</c> là JSON <see cref="TaoCauHoiCommand"/>, <c>hinhMoi</c> là các ảnh mới,
    /// chèn vào chữ bằng ký hiệu <c>{{media:moi:K}}</c> (K đếm từ 1 theo thứ tự tệp).
    /// </summary>
    [HttpPost]
    [Consumes("multipart/form-data")]
    [RequestSizeLimit(KichThuocRequestToiDa)]
    [RequestFormLimits(MultipartBodyLengthLimit = KichThuocRequestToiDa)]
    [ProducesResponseType<CauHoiChiTietDto>(StatusCodes.Status201Created)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<ActionResult<CauHoiChiTietDto>> Create(
        [FromForm] string duLieu,
        [FromForm] List<IFormFile>? hinhMoi,
        CancellationToken cancellationToken)
    {
        if (DocDuLieu<TaoCauHoiCommand>(duLieu, out var command) is { } loiDuLieu)
        {
            return loiDuLieu;
        }

        var ketQua = await cauHoiCommandService.TaoAsync(command!, DoiTep(hinhMoi), cancellationToken);
        if (!ketQua.ThanhCong)
        {
            return LoiApi.FromLoi(HttpContext, ketQua.Loi!);
        }

        return CreatedAtAction(nameof(GetById), new { maCH = ketQua.GiaTri!.MaCH }, ketQua.GiaTri);
    }

    /// <summary>
    /// Sửa nội dung; bắt buộc gửi <c>phienBan</c>, lệch trả 409 CONCURRENCY_CONFLICT. Multipart như
    /// <see cref="Create"/>; ảnh cũ giữ bằng ký hiệu <c>{{media:VITRI:THUTU}}</c>, ảnh cũ không còn
    /// ký hiệu bị xóa.
    /// </summary>
    [HttpPut("{maCH:int}")]
    [Consumes("multipart/form-data")]
    [RequestSizeLimit(KichThuocRequestToiDa)]
    [RequestFormLimits(MultipartBodyLengthLimit = KichThuocRequestToiDa)]
    [ProducesResponseType<CauHoiChiTietDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<ActionResult<CauHoiChiTietDto>> Update(
        int maCH,
        [FromForm] string duLieu,
        [FromForm] List<IFormFile>? hinhMoi,
        CancellationToken cancellationToken)
    {
        if (DocDuLieu<SuaCauHoiCommand>(duLieu, out var command) is { } loiDuLieu)
        {
            return loiDuLieu;
        }

        var ketQua = await cauHoiCommandService.SuaAsync(maCH, command!, DoiTep(hinhMoi), cancellationToken);
        return ketQua.ThanhCong ? Ok(ketQua.GiaTri) : LoiApi.FromLoi(HttpContext, ketQua.Loi!);
    }

    /// <summary>Đọc JSON trong phần <c>duLieu</c> và kiểm tra như body JSON; null khi hợp lệ.</summary>
    private ObjectResult? DocDuLieu<T>(string duLieu, out T? command) where T : class
    {
        try
        {
            command = JsonSerializer.Deserialize<T>(duLieu, TuyChonJson);
        }
        catch (JsonException)
        {
            command = null;
        }

        if (command is null)
        {
            return BadRequest(LoiApi.Validation(HttpContext, new Dictionary<string, string[]>
            {
                ["duLieu"] = [LoiKiemTraDuLieu.ThongBaoGiaTriKhongHopLe]
            }));
        }

        var ketQuaKiemTra = new List<ValidationResult>();
        if (Validator.TryValidateObject(command, new ValidationContext(command), ketQuaKiemTra, validateAllProperties: true))
        {
            return null;
        }

        var errors = ketQuaKiemTra
            .SelectMany(loi => (loi.MemberNames.Any() ? loi.MemberNames : ["body"])
                .Select(truong => (Truong: JsonNamingPolicy.CamelCase.ConvertName(truong), ThongBao: loi.ErrorMessage ?? "")))
            .GroupBy(x => x.Truong)
            .ToDictionary(g => g.Key, g => g.Select(x => x.ThongBao).Distinct().ToArray());
        return BadRequest(LoiApi.Validation(HttpContext, errors));
    }

    private static List<TepHinhMoi> DoiTep(List<IFormFile>? hinhMoi) =>
        (hinhMoi ?? []).Select(tep => new TepHinhMoi(tep.FileName, tep.Length, tep.OpenReadStream)).ToList();

    [HttpPatch("{maCH:int}/trang-thai")]
    [ProducesResponseType<CauHoiChiTietDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<CauHoiChiTietDto>> DoiTrangThai(
        int maCH,
        DoiTrangThaiRequest request,
        CancellationToken cancellationToken)
    {
        var ketQua = await cauHoiCommandService.DoiTrangThaiAsync(maCH, request.TrangThai!.Value, cancellationToken);
        return ketQua.ThanhCong ? Ok(ketQua.GiaTri) : LoiApi.FromLoi(HttpContext, ketQua.Loi!);
    }

    /// <summary>Xóa cứng câu hỏi chưa nằm trong đề nào; ngược lại 409 QUESTION_IN_USE.</summary>
    [HttpDelete("{maCH:int}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Delete(int maCH, CancellationToken cancellationToken)
    {
        var ketQua = await cauHoiCommandService.XoaAsync(maCH, cancellationToken);
        return ketQua.ThanhCong ? NoContent() : LoiApi.FromLoi(HttpContext, ketQua.Loi!);
    }
}
