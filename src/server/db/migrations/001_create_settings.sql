/* Migration: Create Settings key-value table */
IF NOT EXISTS (SELECT * FROM sys.objects WHERE object_id = OBJECT_ID(N'[dbo].[Settings]') AND type in (N'U'))
BEGIN
  CREATE TABLE [dbo].[Settings] (
    [id] INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
    [key] NVARCHAR(64) NOT NULL,
    [value] NVARCHAR(256) NOT NULL
  );
END;

/* Seed defaults for fraction and rounding policy */
IF NOT EXISTS (SELECT 1 FROM [dbo].[Settings] WHERE [key] = 'fraccionMinutos')
BEGIN
  INSERT INTO [dbo].[Settings]([key],[value]) VALUES ('fraccionMinutos','30');
END;

IF NOT EXISTS (SELECT 1 FROM [dbo].[Settings] WHERE [key] = 'redondeoPolitica')
BEGIN
  INSERT INTO [dbo].[Settings]([key],[value]) VALUES ('redondeoPolitica','a15');
END;