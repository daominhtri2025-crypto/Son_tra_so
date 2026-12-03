-- =====================================================================
-- Migration 0003 (Giai đoạn 0, bước 3): quy trình biên tập và thẩm định bài học, bài học 2 mức trình bày,
-- hỗ trợ (gọi hỗ trợ, nhờ gọi lại), lớp học tại tổ dân phố, tác vụ nền.
-- Chạy bằng: php api/bin/migrate.php  (hoặc import MỘT lần bằng phpMyAdmin).
-- =====================================================================

-- Người thẩm định chuyên môn (Công an phường, ngân hàng, y tế…) tự đăng nhập để duyệt bài của cơ quan mình.
ALTER TABLE accounts MODIFY role ENUM('admin','volunteer','learner','reviewer') NOT NULL;
ALTER TABLE accounts ADD COLUMN reviewer_org VARCHAR(30) NULL AFTER organization;

-- Vòng đời bài học. Bài đã có từ trước coi là đã đăng (published).
ALTER TABLE lessons
  ADD COLUMN status ENUM('draft','tested','in_review','approved','published','needs_update') NOT NULL DEFAULT 'published' AFTER hidden,
  ADD COLUMN review_version_id BIGINT NULL AFTER status,
  ADD COLUMN last_reviewed_at DATETIME NULL AFTER review_version_id,
  ADD COLUMN review_due_at DATETIME NULL AFTER last_reviewed_at;

-- Phiên bản gửi thẩm định là bản chụp cố định toàn bộ bài (nội dung, câu hỏi, 2 mức trình bày, các bước).
ALTER TABLE lesson_versions
  ADD COLUMN kind ENUM('history','review') NOT NULL DEFAULT 'history' AFTER deleted_at,
  ADD COLUMN snapshot_json MEDIUMTEXT NULL AFTER kind;

-- Phiên bản đang hiển thị cho người học. Sửa bài sau khi đăng không làm đổi bản này cho tới khi đăng lại.
CREATE TABLE IF NOT EXISTS lesson_published (
  lesson_no    INT         NOT NULL,
  version_id   BIGINT      NOT NULL,
  published_by VARCHAR(40) NULL,
  published_at DATETIME    NOT NULL,
  PRIMARY KEY (lesson_no),
  CONSTRAINT fk_published_lesson  FOREIGN KEY (lesson_no)  REFERENCES lessons (lesson_no),
  CONSTRAINT fk_published_version FOREIGN KEY (version_id) REFERENCES lesson_versions (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Hai mức trình bày: easy (mỗi màn hình một bước, câu ngắn) và full (đầy đủ).
CREATE TABLE IF NOT EXISTS lesson_variants (
  lesson_no    INT                 NOT NULL,
  level        ENUM('easy','full') NOT NULL,
  goal         VARCHAR(500)        NULL,
  prepare_text VARCHAR(1000)       NULL,
  safety_note  VARCHAR(1000)       NULL,
  practice     VARCHAR(1000)       NULL,
  PRIMARY KEY (lesson_no, level),
  CONSTRAINT fk_variant_lesson FOREIGN KEY (lesson_no) REFERENCES lessons (lesson_no)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Bước có ảnh: ưu tiên ảnh Android; thao tác khác trên iPhone ghi ở ios_note.
CREATE TABLE IF NOT EXISTS lesson_steps (
  id        INT                 NOT NULL AUTO_INCREMENT,
  lesson_no INT                 NOT NULL,
  level     ENUM('easy','full') NOT NULL,
  step_no   INT                 NOT NULL,
  text      TEXT                NOT NULL,
  image_url VARCHAR(500)        NULL,
  image_alt VARCHAR(300)        NULL,
  ios_note  VARCHAR(1000)       NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_step (lesson_no, level, step_no),
  CONSTRAINT fk_step_lesson FOREIGN KEY (lesson_no) REFERENCES lessons (lesson_no)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Cơ quan bắt buộc thẩm định theo nhóm bài. ward = Ban chỉ đạo chuyển đổi số phường.
CREATE TABLE IF NOT EXISTS review_rules (
  group_no TINYINT     NOT NULL,
  org      VARCHAR(30) NOT NULL,
  PRIMARY KEY (group_no, org)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO review_rules (group_no, org) VALUES (1, 'ward'), (2, 'ward'), (3, 'ward'), (4, 'bank'), (5, 'police');

-- Yêu cầu thẩm định gắn cứng với một phiên bản. method: self (người thẩm định tự duyệt trên web)
-- hoặc proxy (điều phối viên xác nhận thay, bắt buộc có minh chứng).
CREATE TABLE IF NOT EXISTS review_requests (
  id                     INT          NOT NULL AUTO_INCREMENT,
  lesson_no              INT          NOT NULL,
  version_id             BIGINT       NOT NULL,
  org                    VARCHAR(30)  NOT NULL,
  status                 ENUM('pending','approved','changes_requested','superseded') NOT NULL DEFAULT 'pending',
  method                 ENUM('self','proxy') NULL,
  reviewer_account_id    VARCHAR(40)  NULL,
  recorded_by            VARCHAR(40)  NULL,
  evidence_org_name      VARCHAR(200) NULL,
  evidence_reviewer_name VARCHAR(200) NULL,
  evidence_date          DATE         NULL,
  evidence_url           VARCHAR(500) NULL,
  note                   TEXT         NULL,
  created_at             DATETIME     NOT NULL,
  decided_at             DATETIME     NULL,
  PRIMARY KEY (id),
  KEY idx_review_lesson (lesson_no, version_id),
  KEY idx_review_org (org, status),
  CONSTRAINT fk_review_lesson  FOREIGN KEY (lesson_no)  REFERENCES lessons (lesson_no),
  CONSTRAINT fk_review_version FOREIGN KEY (version_id) REFERENCES lesson_versions (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Ca trực hỗ trợ: nút "Gọi hỗ trợ" hiện số của ca đang trực.
CREATE TABLE IF NOT EXISTS support_shifts (
  id            INT         NOT NULL AUTO_INCREMENT,
  volunteer_id  VARCHAR(40) NOT NULL,
  phone_display VARCHAR(30) NOT NULL,
  starts_at     DATETIME    NOT NULL,
  ends_at       DATETIME    NOT NULL,
  PRIMARY KEY (id),
  KEY idx_shift_time (starts_at, ends_at),
  CONSTRAINT fk_shift_volunteer FOREIGN KEY (volunteer_id) REFERENCES accounts (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Nhờ người gọi lại: hàng đợi của tình nguyện viên. Idempotent theo client_id (gửi lại khi mạng chập chờn).
CREATE TABLE IF NOT EXISTS support_requests (
  id               INT          NOT NULL AUTO_INCREMENT,
  account_id       VARCHAR(40)  NULL,
  full_name        VARCHAR(200) NOT NULL,
  phone            VARCHAR(20)  NOT NULL,
  group_id         INT          NULL,
  lesson_no        INT          NULL,
  topic            VARCHAR(500) NOT NULL,
  channel          ENUM('web','phone','paper','zalo') NOT NULL DEFAULT 'web',
  status           ENUM('new','assigned','contacted','resolved','unreachable','closed') NOT NULL DEFAULT 'new',
  assigned_to      VARCHAR(40)  NULL,
  note             TEXT         NULL,
  client_id        VARCHAR(64)  NOT NULL,
  created_at       DATETIME     NOT NULL,
  first_contact_at DATETIME     NULL,
  resolved_at      DATETIME     NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_support_client (client_id),
  KEY idx_support_status (status, created_at),
  KEY idx_support_group (group_id),
  CONSTRAINT fk_support_account FOREIGN KEY (account_id) REFERENCES accounts (id) ON DELETE SET NULL,
  CONSTRAINT fk_support_group   FOREIGN KEY (group_id)   REFERENCES residential_groups (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Lớp học tại tổ dân phố, đăng ký (trên web hoặc nhập lại từ phiếu giấy) và điểm danh.
CREATE TABLE IF NOT EXISTS class_sessions (
  id              INT          NOT NULL AUTO_INCREMENT,
  group_id        INT          NOT NULL,
  title           VARCHAR(200) NOT NULL,
  place           VARCHAR(200) NOT NULL,
  starts_at       DATETIME     NOT NULL,
  capacity        INT          NOT NULL DEFAULT 20,
  lesson_nos_json VARCHAR(500) NOT NULL DEFAULT '[]',
  facilitator_id  VARCHAR(40)  NULL,
  created_by      VARCHAR(40)  NOT NULL,
  created_at      DATETIME     NOT NULL,
  PRIMARY KEY (id),
  KEY idx_class_group_time (group_id, starts_at),
  CONSTRAINT fk_class_group FOREIGN KEY (group_id) REFERENCES residential_groups (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS class_registrations (
  id         INT          NOT NULL AUTO_INCREMENT,
  session_id INT          NOT NULL,
  full_name  VARCHAR(200) NOT NULL,
  phone      VARCHAR(20)  NULL,
  account_id VARCHAR(40)  NULL,
  source     ENUM('web','paper') NOT NULL,
  attended   TINYINT(1)   NOT NULL DEFAULT 0,
  entered_by VARCHAR(40)  NULL,
  created_at DATETIME     NOT NULL,
  PRIMARY KEY (id),
  KEY idx_registration_session (session_id),
  CONSTRAINT fk_registration_session FOREIGN KEY (session_id) REFERENCES class_sessions (id) ON DELETE CASCADE,
  CONSTRAINT fk_registration_account FOREIGN KEY (account_id) REFERENCES accounts (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
