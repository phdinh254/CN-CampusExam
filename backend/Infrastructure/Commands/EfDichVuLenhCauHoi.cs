using System.Data;
using CampusExam.Application.CauHoi;
using CampusExam.Application.Common;
using CampusExam.Application.Common.Models;
using CampusExam.Domain.Entities;
using CampusExam.Infrastructure.Persistence;
using CampusExam.Infrastructure.Queries;
using Microsoft.EntityFrameworkCore;

namespace CampusExam.Infrastructure.Commands;

public sealed class EfDichVuLenhCauHoi(
    CampusExamDbContext dbContext,
    TimeProvider timeProvider,
    ILuuTruTep fileStorage,
    ILogger<EfDichVuLenhCauHoi> logger) : IDichVuLenhCauHoi
{
    /// <summary>Số lần thử lại khi hai request cùng lấy một STT (hiếm vì đã khóa phạm vi).</summary>
    private const int SoLanThuCapStt = 3;

    public async Task<KetQua<CauHoiChiTietDto>> TaoAsync(
        TaoCauHoiCommand command,
        IReadOnlyList<TepHinhMoi> hinhMoi,
        CancellationToken cancellationToken)
    {
        var kqht = await dbContext.KqHocTaps
            .AsNoTracking()
            .Where(x => x.MaKQHT == command.MaKQHT)
            .Select(x => new { x.KyHieu, x.TrangThai })
            .SingleOrDefaultAsync(cancellationToken);

        if (kqht is null)
        {
            return new LoiNghiepVu(
                LoaiLoi.KhongHopLe,
                MaLoi.ValidationFailed,
                "Dữ liệu không hợp lệ",
                Truong: "maKQHT",
                ChiTiet: "KQHT không tồn tại.");
        }

        if (kqht.TrangThai != (short)TrangThaiSuDung.DangSuDung)
        {
            return new LoiNghiepVu(
                LoaiLoi.XungDot,
                MaLoi.KqhtInactive,
                "KQHT đã ngừng sử dụng",
                "Không thêm được câu hỏi vào KQHT đã ngừng sử dụng.");
        }

        var bayGio = timeProvider.GetUtcNow().UtcDateTime;
        var mime = await XuLyHinhCauHoi.NhanDangAsync(hinhMoi, cancellationToken);
        if (!mime.ThanhCong)
        {
            return mime.Loi!;
        }

        var keHoach = XuLyHinhCauHoi.LapKeHoach(command, hinhMoi, mime.GiaTri!, [], bayGio);
        if (!keHoach.ThanhCong)
        {
            return keHoach.Loi!;
        }

        var keDaGhi = await GhiAnhMoiAsync(keHoach.GiaTri!.AnhMoi, cancellationToken);
        try
        {
            for (var lan = 1; ; lan++)
            {
                await using var transaction = await dbContext.Database.BeginTransactionAsync(
                    IsolationLevel.Serializable,
                    cancellationToken);

                // UPDLOCK + HOLDLOCK khóa phạm vi (KQHT, mức độ) tới hết transaction,
                // nên hai request đồng thời không cùng lấy một STT.
                var stt = (await dbContext.Database
                    .SqlQuery<int>($"""
                        SELECT ISNULL(MAX(STT), 0) + 1 AS [Value]
                        FROM dbo.CAUHOI WITH (UPDLOCK, HOLDLOCK)
                        WHERE MAKQHT = {command.MaKQHT} AND MAMD = {command.MaMD}
                        """)
                    .ToListAsync(cancellationToken)).Single();

                var cauHoi = new CauHoi
                {
                    MaKQHT = command.MaKQHT,
                    MaMD = command.MaMD,
                    KyHieu = kqht.KyHieu,
                    Stt = stt,
                    MaCauHoi = CauHoi.TaoMaCauHoi(kqht.KyHieu, command.MaMD, stt),
                    TrangThai = CauHoi.TrangThaiDangSuDung,
                    NgayTao = bayGio
                };
                GanNoiDung(cauHoi, command, keHoach.GiaTri.Chu);
                dbContext.CauHois.Add(cauHoi);
                var dongHinh = new List<TaiNguyenCauHoi>();

                try
                {
                    await dbContext.SaveChangesAsync(cancellationToken);
                    dongHinh.AddRange(keHoach.GiaTri.AnhMoi.Select(anh => XuLyHinhCauHoi.TaoDong(anh, cauHoi.MaCH, bayGio)));
                    dbContext.TaiNguyenCauHois.AddRange(dongHinh);
                    await dbContext.SaveChangesAsync(cancellationToken);
                    await transaction.CommitAsync(cancellationToken);
                    keDaGhi.Clear();
                    return KetQua<CauHoiChiTietDto>.Ok((await TaiChiTietAsync(cauHoi.MaCH, cancellationToken))!);
                }
                catch (DbUpdateException exception) when (SqlLoi.LaTrungKhoa(exception) && lan < SoLanThuCapStt)
                {
                    dbContext.Entry(cauHoi).State = EntityState.Detached;
                    foreach (var dong in dongHinh)
                    {
                        dbContext.Entry(dong).State = EntityState.Detached;
                    }

                    await transaction.RollbackAsync(cancellationToken);
                }
            }
        }
        finally
        {
            // Chỉ còn key khi lưu thất bại: xóa ảnh vừa ghi để không để lại file rác.
            await XoaFileAsync(keDaGhi);
        }
    }

    public async Task<KetQua<CauHoiChiTietDto>> SuaAsync(
        int maCH,
        SuaCauHoiCommand command,
        IReadOnlyList<TepHinhMoi> hinhMoi,
        CancellationToken cancellationToken)
    {
        var cauHoi = await dbContext.CauHois.SingleOrDefaultAsync(x => x.MaCH == maCH, cancellationToken);
        if (cauHoi is null)
        {
            return KhongTimThay(maCH);
        }

        var bayGio = timeProvider.GetUtcNow().UtcDateTime;
        var mime = await XuLyHinhCauHoi.NhanDangAsync(hinhMoi, cancellationToken);
        if (!mime.ThanhCong)
        {
            return mime.Loi!;
        }

        var anhCu = await dbContext.TaiNguyenCauHois.Where(x => x.MaCH == maCH).ToListAsync(cancellationToken);
        var keHoach = XuLyHinhCauHoi.LapKeHoach(command, hinhMoi, mime.GiaTri!, anhCu, bayGio);
        if (!keHoach.ThanhCong)
        {
            return keHoach.Loi!;
        }

        var keDaGhi = await GhiAnhMoiAsync(keHoach.GiaTri!.AnhMoi, cancellationToken);
        try
        {
            // Phiên bản client đã xem là giá trị gốc: lệch với database thì UPDATE không khớp dòng nào.
            dbContext.Entry(cauHoi).Property(x => x.PhienBan).OriginalValue = command.PhienBanBytes()!;
            GanNoiDung(cauHoi, command, keHoach.GiaTri.Chu);
            cauHoi.NgayCapNhat = bayGio;
            dbContext.TaiNguyenCauHois.RemoveRange(keHoach.GiaTri.AnhCuBo);
            dbContext.TaiNguyenCauHois.AddRange(keHoach.GiaTri.AnhMoi.Select(anh => XuLyHinhCauHoi.TaoDong(anh, maCH, bayGio)));

            try
            {
                await dbContext.SaveChangesAsync(cancellationToken);
            }
            catch (Exception exception) when (exception is DbUpdateConcurrencyException || SqlLoi.LaTrungKhoa(exception))
            {
                // Trùng khóa (MACH, VITRI, THUTU): một lần sửa khác vừa thêm ảnh cùng vị trí.
                dbContext.ChangeTracker.Clear();
                return new LoiNghiepVu(
                    LoaiLoi.XungDot,
                    MaLoi.ConcurrencyConflict,
                    "Câu hỏi đã bị thay đổi",
                    "Câu hỏi vừa được sửa ở nơi khác. Tải lại để xem bản mới nhất trước khi sửa.");
            }

            keDaGhi.Clear();
        }
        finally
        {
            await XoaFileAsync(keDaGhi);
        }

        // Đề đã sinh dùng chung file với câu hỏi (TAINGUYEN_GOMCAU cùng StorageKey): chỉ xóa file
        // không đề nào còn dùng. Xóa sau khi lưu: lỗi xóa chỉ để lại file mồ côi, không mất dữ liệu.
        var keyBo = keHoach.GiaTri.AnhCuBo.Select(x => x.StorageKey).ToList();
        if (keyBo.Count > 0)
        {
            var keyTrongDe = await dbContext.TaiNguyenGomCaus
                .Where(x => keyBo.Contains(x.StorageKey))
                .Select(x => x.StorageKey)
                .ToListAsync(CancellationToken.None);
            await XoaFileAsync(keyBo.Except(keyTrongDe).ToList());
        }

        return KetQua<CauHoiChiTietDto>.Ok((await TaiChiTietAsync(maCH, cancellationToken))!);
    }

    public async Task<KetQua<CauHoiChiTietDto>> DoiTrangThaiAsync(
        int maCH,
        TrangThaiSuDung trangThai,
        CancellationToken cancellationToken)
    {
        var bayGio = timeProvider.GetUtcNow().UtcDateTime;
        var soDong = await dbContext.CauHois
            .Where(x => x.MaCH == maCH)
            .ExecuteUpdateAsync(
                setters => setters
                    .SetProperty(x => x.TrangThai, (short)trangThai)
                    .SetProperty(x => x.NgayCapNhat, bayGio),
                cancellationToken);

        if (soDong == 0)
        {
            return KhongTimThay(maCH);
        }

        return KetQua<CauHoiChiTietDto>.Ok((await TaiChiTietAsync(maCH, cancellationToken))!);
    }

    public async Task<KetQua<KhongCo>> XoaAsync(int maCH, CancellationToken cancellationToken)
    {
        if (!await dbContext.CauHois.AnyAsync(x => x.MaCH == maCH, cancellationToken))
        {
            return KhongTimThay(maCH);
        }

        if (await dbContext.GomCaus.AnyAsync(x => x.MaCH == maCH, cancellationToken))
        {
            return DangDuocDung();
        }

        var keyHinh = await dbContext.TaiNguyenCauHois
            .Where(x => x.MaCH == maCH)
            .Select(x => x.StorageKey)
            .ToListAsync(cancellationToken);
        try
        {
            await using var transaction = await dbContext.Database.BeginTransactionAsync(cancellationToken);
            await dbContext.TaiNguyenCauHois.Where(x => x.MaCH == maCH).ExecuteDeleteAsync(cancellationToken);
            await dbContext.CauHois.Where(x => x.MaCH == maCH).ExecuteDeleteAsync(cancellationToken);
            await transaction.CommitAsync(cancellationToken);
        }
        catch (Exception exception) when (SqlLoi.LaViPhamRangBuoc(exception))
        {
            // Câu hỏi vừa được đưa vào một đề trong lúc xóa.
            return DangDuocDung();
        }

        // Xóa file sau khi commit: lỗi xóa file chỉ để lại file mồ côi, không mất dữ liệu.
        await XoaFileAsync(keyHinh);

        return KetQua<KhongCo>.Ok(default);
    }

    private Task<CauHoiChiTietDto?> TaiChiTietAsync(int maCH, CancellationToken cancellationToken) =>
        new EfTruyXuatCauHoi(dbContext).GetByIdAsync(maCH, cancellationToken);

    /// <summary>Ghi file ảnh mới trước khi lưu database; trả danh sách key đã ghi để xóa nếu lưu thất bại.</summary>
    private async Task<List<string>> GhiAnhMoiAsync(IReadOnlyList<AnhMoiCanLuu> anhMoi, CancellationToken cancellationToken)
    {
        var keDaGhi = new List<string>();
        try
        {
            foreach (var anh in anhMoi)
            {
                await using var stream = anh.Tep.MoDoc();
                await fileStorage.SaveAsync(anh.StorageKey, stream, cancellationToken);
                keDaGhi.Add(anh.StorageKey);
            }
        }
        catch
        {
            await XoaFileAsync(keDaGhi);
            throw;
        }

        return keDaGhi;
    }

    /// <summary>
    /// Xóa file không ném lỗi: file đang được đọc (Windows khóa khi mở) hoặc lỗi ổ đĩa chỉ để lại
    /// file mồ côi, không được biến lần lưu đã thành công thành lỗi.
    /// </summary>
    private async Task XoaFileAsync(IReadOnlyList<string> keys)
    {
        foreach (var key in keys)
        {
            try
            {
                await fileStorage.DeleteAsync(key, CancellationToken.None);
            }
            catch (Exception exception) when (exception is IOException or UnauthorizedAccessException)
            {
                logger.LogWarning(exception, "Không xóa được file ảnh {StorageKey}; file được giữ lại.", key);
            }
        }
    }

    /// <param name="chu">Nội dung và 4 phương án đã viết lại ký hiệu ảnh, theo thứ tự NOIDUNG, A, B, C, D.</param>
    private static void GanNoiDung(CauHoi cauHoi, NoiDungCauHoiCommand command, string[] chu)
    {
        cauHoi.NoiDung = chu[0];
        cauHoi.DaA = chu[1];
        cauHoi.DaB = chu[2];
        cauHoi.DaC = chu[3];
        cauHoi.DaD = chu[4];
        cauHoi.DapAnDung = command.DapAnDung.ToUpperInvariant();
        cauHoi.CoDinhDa = command.CoDinhDapAn ? (short)1 : (short)0;
        cauHoi.GhiChu = string.IsNullOrWhiteSpace(command.GhiChu) ? null : command.GhiChu.Trim();
    }

    private static LoiNghiepVu KhongTimThay(int maCH) => new(
        LoaiLoi.KhongTimThay,
        MaLoi.QuestionNotFound,
        "Không tìm thấy câu hỏi",
        $"Không tồn tại câu hỏi có mã {maCH}.");

    private static LoiNghiepVu DangDuocDung() => new(
        LoaiLoi.XungDot,
        MaLoi.QuestionInUse,
        "Câu hỏi đã nằm trong đề thi",
        "Câu hỏi đã được dùng trong đề nên không xóa được; hãy chuyển sang ngừng sử dụng.");
}
