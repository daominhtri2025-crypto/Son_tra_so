-- =====================================================================
-- Migration 0002 (Giai đoạn 0, bước 2): học viên không cần email, tổ dân phố, thẻ QR + PIN,
-- đăng nhập bằng số điện thoại + PIN, đồng ý quyền riêng tư, nhật ký kiểm toán.
-- Chạy bằng: php api/bin/migrate.php  (hoặc import MỘT lần bằng phpMyAdmin).
-- =====================================================================

-- B2: học viên do tình nguyện viên tạo có thể không có email (UNIQUE vẫn cho phép nhiều NULL).
ALTER TABLE accounts MODIFY email VARCHAR(190) NULL;

-- B10: thời điểm người học (hoặc TNV thay mặt, có xác nhận) đồng ý chính sách quyền riêng tư.
ALTER TABLE accounts ADD COLUMN privacy_consent_at DATETIME NULL AFTER locked_until;

-- Tổ dân phố.
CREATE TABLE IF NOT EXISTS residential_groups (
  id         INT          NOT NULL AUTO_INCREMENT,
  name       VARCHAR(120) NOT NULL,
  created_at DATETIME     NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_group_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Phạm vi của tình nguyện viên: chỉ thấy học viên thuộc tổ được giao.
CREATE TABLE IF NOT EXISTS volunteer_groups (
  account_id VARCHAR(40) NOT NULL,
  group_id   INT         NOT NULL,
  PRIMARY KEY (account_id, group_id),
  KEY idx_volunteer_groups_group (group_id),
  CONSTRAINT fk_vg_account FOREIGN KEY (account_id) REFERENCES accounts (id) ON DELETE CASCADE,
  CONSTRAINT fk_vg_group   FOREIGN KEY (group_id)   REFERENCES residential_groups (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Hồ sơ học viên do TNV cấp: tổ, số điện thoại (tra cứu bằng phone_hash), PIN dùng chung cho thẻ và SĐT.
CREATE TABLE IF NOT EXISTS learner_profiles (
  account_id     VARCHAR(40)  NOT NULL,
  group_id       INT          NULL,
  phone_hash     CHAR(64)     NULL,             -- HMAC-SHA256 của số đã chuẩn hóa (Support\Secrets)
  pin_hash       VARCHAR(255) NOT NULL,
  pin_updated_at DATETIME     NOT NULL,
  created_by     VARCHAR(40)  NULL,
  created_at     DATETIME     NOT NULL,
  PRIMARY KEY (account_id),
  UNIQUE KEY uq_profile_phone (phone_hash),
  KEY idx_profile_group (group_id),
  CONSTRAINT fk_profile_account FOREIGN KEY (account_id) REFERENCES accounts (id) ON DELETE CASCADE,
  CONSTRAINT fk_profile_group   FOREIGN KEY (group_id)   REFERENCES residential_groups (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Thẻ đăng nhập QR: chỉ lưu SHA-256 của token 128 bit in trên thẻ. Thu hồi bằng revoked_at.
CREATE TABLE IF NOT EXISTS login_cards (
  id           VARCHAR(40) NOT NULL,
  account_id   VARCHAR(40) NOT NULL,
  token_hash   CHAR(64)    NOT NULL,
  created_by   VARCHAR(40) NULL,
  created_at   DATETIME    NOT NULL,
  last_used_at DATETIME    NULL,
  revoked_at   DATETIME    NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_card_token (token_hash),
  KEY idx_card_account (account_id),
  CONSTRAINT fk_card_account FOREIGN KEY (account_id) REFERENCES accounts (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Nhật ký kiểm toán: cấp thẻ, cấp lại PIN, thu hồi thẻ, xóa tài khoản…
CREATE TABLE IF NOT EXISTS audit_log (
  id          BIGINT       NOT NULL AUTO_INCREMENT,
  actor_id    VARCHAR(40)  NULL,
  action      VARCHAR(60)  NOT NULL,
  target_id   VARCHAR(40)  NULL,
  detail_json TEXT         NULL,
  created_at  DATETIME     NOT NULL,
  PRIMARY KEY (id),
  KEY idx_audit_target (target_id, created_at),
  KEY idx_audit_action (action, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
