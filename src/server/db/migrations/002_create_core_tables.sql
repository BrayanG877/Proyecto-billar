-- Core domain tables: Mesas, Sesiones, Productos, Ventas, Incidencias, Auditoria

IF NOT EXISTS (SELECT * FROM sys.objects WHERE object_id = OBJECT_ID(N'[dbo].[Mesas]') AND type in (N'U'))
BEGIN
  CREATE TABLE [dbo].[Mesas] (
    [id] INT IDENTITY(1,1) PRIMARY KEY,
    [nombre] NVARCHAR(100) NOT NULL,
    [tipo] NVARCHAR(32) NOT NULL, -- 'pool' | 'tres_bandas' | 'snooker'
    [estado] NVARCHAR(32) NOT NULL DEFAULT 'libre', -- 'libre' | 'ocupada' | 'mantenimiento'
    [createdAt] DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    [updatedAt] DATETIME2 NULL
  );
END

IF NOT EXISTS (SELECT * FROM sys.objects WHERE object_id = OBJECT_ID(N'[dbo].[Sesiones]') AND type in (N'U'))
BEGIN
  CREATE TABLE [dbo].[Sesiones] (
    [id] INT IDENTITY(1,1) PRIMARY KEY,
    [mesaId] INT NOT NULL,
    [inicio] DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    [fin] DATETIME2 NULL,
    [estado] NVARCHAR(32) NOT NULL DEFAULT 'abierta', -- 'abierta' | 'cerrada'
    [total] DECIMAL(18,2) NULL,
    [detalle] NVARCHAR(MAX) NULL,
    CONSTRAINT FK_Sesiones_Mesa FOREIGN KEY (mesaId) REFERENCES [dbo].[Mesas](id)
  );
END

IF NOT EXISTS (SELECT * FROM sys.objects WHERE object_id = OBJECT_ID(N'[dbo].[Productos]') AND type in (N'U'))
BEGIN
  CREATE TABLE [dbo].[Productos] (
    [id] INT IDENTITY(1,1) PRIMARY KEY,
    [nombre] NVARCHAR(200) NOT NULL,
    [precio] DECIMAL(18,2) NOT NULL,
    [favorito] BIT NOT NULL DEFAULT 0,
    [activo] BIT NOT NULL DEFAULT 1,
    [createdAt] DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    [updatedAt] DATETIME2 NULL
  );
END

IF NOT EXISTS (SELECT * FROM sys.objects WHERE object_id = OBJECT_ID(N'[dbo].[Ventas]') AND type in (N'U'))
BEGIN
  CREATE TABLE [dbo].[Ventas] (
    [id] INT IDENTITY(1,1) PRIMARY KEY,
    [sesionId] INT NULL,
    [metodo] NVARCHAR(32) NOT NULL, -- 'efectivo' | 'transferencia' | 'qr'
    [total] DECIMAL(18,2) NOT NULL,
    [createdAt] DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    CONSTRAINT FK_Ventas_Sesion FOREIGN KEY (sesionId) REFERENCES [dbo].[Sesiones](id)
  );
END

IF NOT EXISTS (SELECT * FROM sys.objects WHERE object_id = OBJECT_ID(N'[dbo].[VentaLineas]') AND type in (N'U'))
BEGIN
  CREATE TABLE [dbo].[VentaLineas] (
    [id] INT IDENTITY(1,1) PRIMARY KEY,
    [ventaId] INT NOT NULL,
    [productoId] INT NULL,
    [nombre] NVARCHAR(200) NOT NULL,
    [cantidad] INT NOT NULL,
    [precio] DECIMAL(18,2) NOT NULL,
    CONSTRAINT FK_VentaLineas_Venta FOREIGN KEY (ventaId) REFERENCES [dbo].[Ventas](id),
    CONSTRAINT FK_VentaLineas_Producto FOREIGN KEY (productoId) REFERENCES [dbo].[Productos](id)
  );
END

IF NOT EXISTS (SELECT * FROM sys.objects WHERE object_id = OBJECT_ID(N'[dbo].[Incidencias]') AND type in (N'U'))
BEGIN
  CREATE TABLE [dbo].[Incidencias] (
    [id] INT IDENTITY(1,1) PRIMARY KEY,
    [mesaId] INT NULL,
    [sesionId] INT NULL,
    [tipo] NVARCHAR(64) NOT NULL,
    [descripcion] NVARCHAR(MAX) NULL,
    [createdAt] DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    CONSTRAINT FK_Incidencias_Mesa FOREIGN KEY (mesaId) REFERENCES [dbo].[Mesas](id),
    CONSTRAINT FK_Incidencias_Sesion FOREIGN KEY (sesionId) REFERENCES [dbo].[Sesiones](id)
  );
END

IF NOT EXISTS (SELECT * FROM sys.objects WHERE object_id = OBJECT_ID(N'[dbo].[Auditoria]') AND type in (N'U'))
BEGIN
  CREATE TABLE [dbo].[Auditoria] (
    [id] INT IDENTITY(1,1) PRIMARY KEY,
    [entidad] NVARCHAR(64) NOT NULL, -- 'Mesa' | 'Sesion' | 'Producto' | 'Venta' | 'Incidencia' | 'Settings'
    [accion] NVARCHAR(64) NOT NULL,  -- 'CREAR' | 'ACTUALIZAR' | 'ELIMINAR' | 'CERRAR' | etc
    [detalle] NVARCHAR(MAX) NULL,
    [createdAt] DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
  );
END
