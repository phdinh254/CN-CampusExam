-- CampusExam - thêm thông tin thí sinh theo tệp danh sách của nhà trường.
-- Tệp nhập thí sinh có các cột Thư điện tử, Địa chỉ, Trường, Khoa, Bộ môn, Ngành, Phòng thi, Ca
-- nên THISINH thêm 8 cột tương ứng, đều không bắt buộc. Phòng thi và Ca chỉ là thông tin hồ sơ:
-- không đổi quy tắc một kỳ thi = một ca và phòng ghi kèm số máy khi phân công.
-- Chạy lại được. Lỗi ở bất kỳ bước nào sẽ hoàn tác toàn bộ.
USE [CampusExam];
GO

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
SET XACT_ABORT ON;
SET NOCOUNT ON;
GO

IF COL_LENGTH(N'dbo.THISINH', N'EMAIL') IS NOT NULL
   AND COL_LENGTH(N'dbo.THISINH', N'DIACHI') IS NOT NULL
   AND COL_LENGTH(N'dbo.THISINH', N'TRUONG') IS NOT NULL
   AND COL_LENGTH(N'dbo.THISINH', N'KHOA') IS NOT NULL
   AND COL_LENGTH(N'dbo.THISINH', N'BOMON') IS NOT NULL
   AND COL_LENGTH(N'dbo.THISINH', N'NGANH') IS NOT NULL
   AND COL_LENGTH(N'dbo.THISINH', N'PHONGTHI') IS NOT NULL
   AND COL_LENGTH(N'dbo.THISINH', N'CA') IS NOT NULL
BEGIN
    PRINT N'Migration 07 đã được áp dụng, bỏ qua.';
    SET NOEXEC ON;
END;
GO

BEGIN TRANSACTION;
GO

IF COL_LENGTH(N'dbo.THISINH', N'EMAIL') IS NULL
    ALTER TABLE dbo.THISINH ADD EMAIL varchar(100) NULL;
IF COL_LENGTH(N'dbo.THISINH', N'DIACHI') IS NULL
    ALTER TABLE dbo.THISINH ADD DIACHI nvarchar(200) NULL;
IF COL_LENGTH(N'dbo.THISINH', N'TRUONG') IS NULL
    ALTER TABLE dbo.THISINH ADD TRUONG nvarchar(150) NULL;
IF COL_LENGTH(N'dbo.THISINH', N'KHOA') IS NULL
    ALTER TABLE dbo.THISINH ADD KHOA nvarchar(100) NULL;
IF COL_LENGTH(N'dbo.THISINH', N'BOMON') IS NULL
    ALTER TABLE dbo.THISINH ADD BOMON nvarchar(100) NULL;
IF COL_LENGTH(N'dbo.THISINH', N'NGANH') IS NULL
    ALTER TABLE dbo.THISINH ADD NGANH nvarchar(100) NULL;
IF COL_LENGTH(N'dbo.THISINH', N'PHONGTHI') IS NULL
    ALTER TABLE dbo.THISINH ADD PHONGTHI nvarchar(50) NULL;
IF COL_LENGTH(N'dbo.THISINH', N'CA') IS NULL
    ALTER TABLE dbo.THISINH ADD CA nvarchar(20) NULL;
GO
IF @@TRANCOUNT = 0 SET NOEXEC ON;
GO

COMMIT TRANSACTION;
GO

SET NOEXEC OFF;
GO
