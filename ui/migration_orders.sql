USE dzaki_wallet;

CREATE TABLE IF NOT EXISTS orders (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  order_code VARCHAR(32) NOT NULL UNIQUE,
  contact VARCHAR(190) NOT NULL,
  service VARCHAR(64) NOT NULL,
  method ENUM('qris', 'bank', 'ewallet') NOT NULL DEFAULT 'qris',
  amount DECIMAL(15, 2) NOT NULL,
  status ENUM('pending', 'paid', 'processing', 'completed', 'cancelled') NOT NULL DEFAULT 'pending',
  note TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;
