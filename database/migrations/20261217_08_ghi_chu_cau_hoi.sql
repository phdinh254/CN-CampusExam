-- CampusExam - lưu cột Ghi chú của mẫu IU03.
-- Mẫu IU05 của giảng viên có ghi chú thật (ví dụ mã chuẩn đầu ra IU05.2.1.1) nên CAUHOI thêm GHICHU,
-- không bắt buộc. Ghi chú chỉ quản trị viên xem, không trả cho thí sinh.
-- Chạy lại được. Lỗi ở bất kỳ bước nào sẽ hoàn tác toàn bộ.
USE [CampusExam];
GO

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
SET XACT_ABORT ON;
SET NOCOUNT ON;
GO

IF COL_LENGTH(N'dbo.CAUHOI', N'GHICHU') IS NOT NULL
BEGIN
    PRINT N'Migration 08 đã được áp dụng, bỏ qua.';
    SET NOEXEC ON;
END;
GO

BEGIN TRANSACTION;
GO

ALTER TABLE dbo.CAUHOI ADD GHICHU nvarchar(500) NULL;
GO
IF @@TRANCOUNT = 0 SET NOEXEC ON;
GO

COMMIT TRANSACTION;
GO

SET NOEXEC OFF;
GO
