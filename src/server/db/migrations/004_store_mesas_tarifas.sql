-- Per-store mesas and per-type tariffs

-- Add storeId, tarifaBase, fraccionMinutos to Mesas if missing
IF COL_LENGTH('dbo.Mesas','storeId') IS NULL
BEGIN
  ALTER TABLE dbo.Mesas ADD storeId INT NULL;
  ALTER TABLE dbo.Mesas ADD CONSTRAINT FK_Mesas_Store FOREIGN KEY (storeId) REFERENCES dbo.Stores(id);
END

IF COL_LENGTH('dbo.Mesas','tarifaBase') IS NULL
BEGIN
  ALTER TABLE dbo.Mesas ADD tarifaBase DECIMAL(18,2) NULL;
END

IF COL_LENGTH('dbo.Mesas','fraccionMinutos') IS NULL
BEGIN
  ALTER TABLE dbo.Mesas ADD fraccionMinutos INT NULL;
END

-- Create MesaTarifas table (per store + mesa type)
IF NOT EXISTS (SELECT * FROM sys.objects WHERE object_id = OBJECT_ID(N'[dbo].[MesaTarifas]') AND type in (N'U'))
BEGIN
  CREATE TABLE [dbo].[MesaTarifas] (
    [id] INT IDENTITY(1,1) PRIMARY KEY,
    [storeId] INT NOT NULL,
    [tipo] NVARCHAR(32) NOT NULL, -- 'pool' | 'tres_bandas' | 'snooker'
    [tarifa] DECIMAL(18,2) NOT NULL,
    [fraccionMinutos] INT NOT NULL DEFAULT 30,
    [createdAt] DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    CONSTRAINT FK_MesaTarifas_Store FOREIGN KEY (storeId) REFERENCES [dbo].[Stores](id),
    CONSTRAINT UQ_MesaTarifas UNIQUE (storeId, tipo)
  );
END

-- Seed example for 'Billares el embajador' ONLY if it has no mesas yet
DECLARE @embajadorId INT = (SELECT TOP 1 id FROM dbo.Stores WHERE name = N'Billares el embajador');
IF @embajadorId IS NOT NULL AND NOT EXISTS (SELECT 1 FROM dbo.Mesas WHERE storeId = @embajadorId)
BEGIN
  -- Create mesas: 1 pool, 2 tres_bandas
  INSERT INTO dbo.Mesas (nombre, tipo, estado, storeId, fraccionMinutos)
  VALUES (N'Mesa Pool #1', N'pool', N'libre', @embajadorId, 30);
  INSERT INTO dbo.Mesas (nombre, tipo, estado, storeId, fraccionMinutos)
  VALUES (N'Mesa 3 bandas #1', N'tres_bandas', N'libre', @embajadorId, 30);
  INSERT INTO dbo.Mesas (nombre, tipo, estado, storeId, fraccionMinutos)
  VALUES (N'Mesa 3 bandas #2', N'tres_bandas', N'libre', @embajadorId, 30);

  -- Optional default tariffs placeholders (set tarifa later via UI)
  IF NOT EXISTS (SELECT 1 FROM dbo.MesaTarifas WHERE storeId=@embajadorId AND tipo=N'pool')
    INSERT INTO dbo.MesaTarifas(storeId, tipo, tarifa, fraccionMinutos) VALUES(@embajadorId, N'pool', 0, 30);
  IF NOT EXISTS (SELECT 1 FROM dbo.MesaTarifas WHERE storeId=@embajadorId AND tipo=N'tres_bandas')
    INSERT INTO dbo.MesaTarifas(storeId, tipo, tarifa, fraccionMinutos) VALUES(@embajadorId, N'tres_bandas', 0, 30);
END
