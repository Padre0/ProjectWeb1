USE dzaki_wallet;

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS role ENUM('user', 'admin') NOT NULL DEFAULT 'user',
  ADD COLUMN IF NOT EXISTS account_status ENUM('active', 'inactive') NOT NULL DEFAULT 'active';
