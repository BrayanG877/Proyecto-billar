-- Stores table for multi-tenant store selection and authentication

IF NOT EXISTS (SELECT * FROM sys.objects WHERE object_id = OBJECT_ID(N'[dbo].[Stores]') AND type in (N'U'))
BEGIN
  CREATE TABLE [dbo].[Stores] (
    [id] INT IDENTITY(1,1) PRIMARY KEY,
    [name] NVARCHAR(150) NOT NULL UNIQUE,
    [passwordHash] NVARCHAR(255) NOT NULL,
    [active] BIT NOT NULL DEFAULT 1,
    [createdAt] DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    [updatedAt] DATETIME2 NULL
  );
END

-- Seed default store: Billares el embajador, password 'wil123'
IF NOT EXISTS (SELECT 1 FROM [dbo].[Stores] WHERE [name] = 'Billares el embajador')
BEGIN
  -- This hash corresponds to bcrypt of 'wil123' with cost ~10
  INSERT INTO [dbo].[Stores] ([name], [passwordHash], [active])
  VALUES ('Billares el embajador', '$2b$10$0hC5oJjv2Yl2WwIuE3H8uOeQeQbJb7m8OQ0V2JYI9KJX8tQHc3x2q', 1);
END
