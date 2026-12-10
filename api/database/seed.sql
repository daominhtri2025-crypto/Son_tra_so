-- Nội dung bài học ban đầu Sơn Trà Số (không chứa tài khoản hay mật khẩu)
INSERT IGNORE INTO lessons (lesson_no, title, group_no, body, quiz_json, next_step, video_url, video_type, video_filename, audio_url, audio_type, audio_filename, hidden, created_at, updated_at) VALUES (0, 'Chỉnh điện thoại cho dễ sử dụng', 1, 'Mục tiêu: Chỉnh điện thoại cho chữ to, chuông to, màn hình dễ nhìn.

Chuẩn bị: Tên các mục có thể hơi khác tùy hãng điện thoại. Không thấy mục nào thì bác nhờ tình nguyện viên chỉ giúp.

1. Tăng cỡ chữ: mở Cài đặt (biểu tượng bánh răng), chọn Màn hình, rồi chọn Cỡ chữ và độ phóng to. Kéo thanh trượt sang phải đến khi chữ vừa mắt.

2. Tăng âm lượng chuông: trong Cài đặt, chọn Âm thanh và rung, rồi kéo thanh nhạc chuông lên mức bác nghe rõ.

3. Khóa xoay màn hình: vuốt từ mép trên màn hình xuống, chạm biểu tượng Tự động xoay để màn hình luôn đứng dọc khi bác nằm đọc.

4. Giữ màn hình sáng lâu hơn: trong mục Màn hình, tìm mục thời gian tắt màn hình và chọn 1 phút hoặc 2 phút.', '{"question":"Khi muốn làm chữ trên điện thoại to hơn để đọc rõ, bác nên vào mục nào trong Cài đặt?","options":["Mục Âm thanh và rung","Mục Pin","Mục Màn hình, rồi Cỡ chữ và độ phóng to","Mục Kết nối (Wi-Fi, Bluetooth)"],"correctChoice":2,"explanation":"Vào Cài đặt, chọn Màn hình, rồi Cỡ chữ và độ phóng to để chữ to hơn. Tên mục có thể hơi khác tùy loại máy."}', 'Bác hãy thử mở Cài đặt và kéo cỡ chữ to hơn một nấc ngay trên máy của mình.', NULL, NULL, NULL, NULL, NULL, NULL, 0, UTC_TIMESTAMP(), UTC_TIMESTAMP());
INSERT IGNORE INTO lessons (lesson_no, title, group_no, body, quiz_json, next_step, video_url, video_type, video_filename, audio_url, audio_type, audio_filename, hidden, created_at, updated_at) VALUES (1, 'Kết nối mạng Wifi và bật dữ liệu di động 4G', 1, 'Mục tiêu: Điện thoại luôn vào được mạng, ở nhà cũng như khi ra ngoài.

1. Kết nối Wi-Fi ở nhà: vuốt từ mép trên màn hình xuống, chạm và giữ biểu tượng Wi-Fi. Chọn tên Wi-Fi nhà mình, rồi nhập đúng mật khẩu.

2. Bật dữ liệu di động khi ra ngoài: vuốt từ mép trên màn hình xuống, chạm biểu tượng Dữ liệu di động (hình hai mũi tên ngược chiều) để biểu tượng sáng màu. Máy sẽ dùng mạng 4G của SIM.

Lưu ý an toàn: Ở nơi công cộng, không dùng Wi-Fi không có mật khẩu để vào ứng dụng ngân hàng hay nhập mật khẩu.', '{"question":"Khi đi ra ngoài đường hoặc ra chợ Mân Thái mà không có Wi-Fi, bác cần bật nút nào để đọc tin tức?","options":["Bật Dữ liệu di động","Bật Chế độ máy bay","Bật Bluetooth","Bật Không làm phiền"],"correctChoice":0,"explanation":"Dữ liệu di động dùng sóng của SIM điện thoại, giúp bác vào mạng khi không có Wi-Fi. Chế độ máy bay thì ngược lại: tắt hết mạng."}', 'Bác nhờ tình nguyện viên xem giúp điện thoại đã bật được dữ liệu di động chưa.', NULL, NULL, NULL, NULL, NULL, NULL, 0, UTC_TIMESTAMP(), UTC_TIMESTAMP());
INSERT IGNORE INTO lessons (lesson_no, title, group_no, body, quiz_json, next_step, video_url, video_type, video_filename, audio_url, audio_type, audio_filename, hidden, created_at, updated_at) VALUES (2, 'Tra cứu thông tin chính thức trên Cổng thông tin Sơn Trà', 2, 'Mục tiêu: Biết vào trang chính thức của phường Sơn Trà để đọc thông báo và lịch làm việc.

1. Địa chỉ chính thức của phường: sontra.danang.gov.vn. Bác gõ đúng địa chỉ này vào ô địa chỉ của trình duyệt.

2. Các mục nên xem: tin hoạt động của Đảng ủy và UBND phường, lịch tiếp công dân, hướng dẫn thủ tục hành chính, thông báo thời tiết và triều cường.

3. Muốn biết hồ sơ đã làm xong chưa: dùng số trên giấy biên nhận để tra trên Cổng dịch vụ công Đà Nẵng (dichvucong.danang.gov.vn), hoặc hỏi Bộ phận một cửa của phường.

Lưu ý an toàn: Trang của cơ quan nhà nước có đuôi .gov.vn. Trang có tên gần giống nhưng đuôi khác (.com, .net) là trang giả.', '{"question":"Trang thông tin điện tử chính thức của phường Sơn Trà có địa chỉ nào?","options":["sontradanang.com","ubndsontra.net","tintucsontra.org","sontra.danang.gov.vn"],"correctChoice":3,"explanation":"Các cơ quan hành chính nhà nước Việt Nam dùng tên miền có đuôi .gov.vn."}', 'Bác lưu trang sontra.danang.gov.vn vào mục trang yêu thích (dấu sao) của trình duyệt.', NULL, NULL, NULL, NULL, NULL, NULL, 0, UTC_TIMESTAMP(), UTC_TIMESTAMP());
INSERT IGNORE INTO lessons (lesson_no, title, group_no, body, quiz_json, next_step, video_url, video_type, video_filename, audio_url, audio_type, audio_filename, hidden, created_at, updated_at) VALUES (3, 'Phản ánh kiến nghị qua Tổng đài 1022 Đà Nẵng', 2, 'Mục tiêu: Bác chủ động báo cho chính quyền khi thấy đèn đường hỏng, ngập nước, rác thải hay mất trật tự ở nơi mình ở.

1. Gọi điện thoại: bấm số 1022 hoặc (0236) 1022 để nói chuyện với điện thoại viên.

2. Dùng ứng dụng Danang Smart City: chụp ảnh nơi xảy ra sự việc (ví dụ hố ga hỏng trên đường Ngô Quyền), ghi nội dung phản ánh, rồi bấm Gửi.

3. Theo dõi kết quả: ghi lại mã phản ánh hệ thống gửi về. Sau đó bác mở lại ứng dụng hoặc gọi 1022 để hỏi kết quả xử lý.', '{"question":"Khi thấy đèn đường hỏng hoặc đường ngập nước trong phường, bà con gọi số nào?","options":["Gọi số quảng cáo dán trên cột điện","Gọi Tổng đài 1022 Đà Nẵng","Chỉ đăng bài lên Facebook cá nhân","Đợi đến buổi họp tổ dân phố cuối năm"],"correctChoice":1,"explanation":"Tổng đài 1022 tiếp nhận phản ánh, kiến nghị của người dân Đà Nẵng và chuyển đến cơ quan có trách nhiệm xử lý."}', 'Bác lưu số 0236 1022 vào danh bạ với tên "Tổng đài 1022 Đà Nẵng".', NULL, NULL, NULL, NULL, NULL, NULL, 0, UTC_TIMESTAMP(), UTC_TIMESTAMP());
INSERT IGNORE INTO lessons (lesson_no, title, group_no, body, quiz_json, next_step, video_url, video_type, video_filename, audio_url, audio_type, audio_filename, hidden, created_at, updated_at) VALUES (4, 'Giao tiếp bằng Zalo an toàn trong tổ dân phố', 3, 'Mục tiêu: Nhận thông báo của tổ dân phố kịp thời, nói chuyện với gia đình mà không bị người lạ quấy rầy.

Chuẩn bị: Tên các mục trong Zalo có thể đổi theo phiên bản. Không thấy mục nào thì bác nhờ tình nguyện viên chỉ giúp.

1. Vào nhóm Zalo của tổ dân phố: nhờ tổ trưởng tổ dân phố thêm bác vào nhóm.

2. Chặn người lạ: mở Zalo, chạm Cá nhân, chạm biểu tượng Cài đặt (bánh răng), chọn Quyền riêng tư. Ở mục Cho phép nhắn tin và Cho phép gọi điện, chọn chỉ Bạn bè. Tắt mục cho người lạ tìm thấy bác qua số điện thoại.

3. Không chuyển tiếp tin đồn chưa được cơ quan chức năng xác nhận.', '{"question":"Để tránh bị người lạ quấy rầy hoặc lừa đảo qua Zalo, bác nên làm gì?","options":["Đổi ảnh đại diện mới","Vào Quyền riêng tư, chọn chỉ Bạn bè được nhắn tin và gọi điện","Xóa hết tin nhắn cũ","Tắt âm báo tin nhắn"],"correctChoice":1,"explanation":"Khi chỉ Bạn bè được nhắn tin và gọi điện, người lạ không liên lạc trực tiếp với bác được nữa."}', 'Bác mở Zalo, vào Quyền riêng tư và chọn chỉ Bạn bè được nhắn tin, gọi điện cho bác.', NULL, NULL, NULL, NULL, NULL, NULL, 0, UTC_TIMESTAMP(), UTC_TIMESTAMP());
INSERT IGNORE INTO lessons (lesson_no, title, group_no, body, quiz_json, next_step, video_url, video_type, video_filename, audio_url, audio_type, audio_filename, hidden, created_at, updated_at) VALUES (5, 'Quét mã QR thanh toán không dùng tiền mặt tại chợ dân sinh', 4, 'Mục tiêu: Tự tin trả tiền bằng cách quét mã QR khi mua hàng ở chợ trong phường, như chợ Mân Thái.

1. Mở ứng dụng ngân hàng hoặc ví điện tử bác đang dùng.

2. Chạm nút Quét mã QR (thường ở giữa phía dưới hoặc ở góc trên màn hình).

3. Đưa camera vào bảng mã QR của người bán. Màn hình sẽ hiện tên người nhận.

4. Nhập đúng số tiền, chạm Tiếp tục. Xem lại tên người nhận và số tiền, rồi xác nhận bằng vân tay hoặc mã PIN.

5. Đưa màn hình báo chuyển tiền thành công cho người bán xem.

Lưu ý an toàn: Luôn xem tên người nhận và số tiền trước khi xác nhận. Không đọc mã PIN hay mã OTP cho ai.', '{"question":"Sau khi quét mã QR của người bán hoa quả ở chợ, việc quan trọng nhất trước khi bấm chuyển tiền là gì?","options":["Bấm chuyển ngay để người bán khỏi chờ","Chụp lại mã QR để lần sau dùng","Tắt dữ liệu di động cho đỡ tốn tiền","Kiểm tra tên người nhận và số tiền hiện trên màn hình"],"correctChoice":3,"explanation":"Luôn nhìn kỹ tên người nhận và số tiền để tránh chuyển nhầm người hoặc thừa số 0."}', 'Bác nhờ tình nguyện viên cùng thực hành quét mã QR với số tiền nhỏ, ví dụ 1.000 đồng.', NULL, NULL, NULL, NULL, NULL, NULL, 0, UTC_TIMESTAMP(), UTC_TIMESTAMP());
INSERT IGNORE INTO lessons (lesson_no, title, group_no, body, quiz_json, next_step, video_url, video_type, video_filename, audio_url, audio_type, audio_filename, hidden, created_at, updated_at) VALUES (6, 'Thanh toán tiền điện, nước định kỳ qua điện thoại', 4, 'Mục tiêu: Trả tiền điện, tiền nước hằng tháng trên điện thoại, không cần ra điểm thu.

1. Chuẩn bị mã khách hàng: xem dòng Mã khách hàng trên hóa đơn điện hoặc hóa đơn nước cũ, hoặc trong tin nhắn của công ty điện lực, công ty cấp nước.

2. Mở ứng dụng ngân hàng, chọn Thanh toán hóa đơn, rồi chọn Tiền điện hoặc Tiền nước.

3. Nhập mã khách hàng. Màn hình hiện tên chủ hộ và số tiền tháng này. Bác xem đúng tên nhà mình rồi mới xác nhận.

4. Muốn tự trả hằng tháng: bật Thanh toán tự động (trích nợ tự động) nếu ngân hàng có. Ngày trừ tiền theo thông báo của ngân hàng; chưa rõ thì bác hỏi ngân hàng.

Lưu ý an toàn: Chỉ trả hóa đơn trong ứng dụng ngân hàng của bác. Không trả qua đường link người lạ gửi.', '{"question":"Mã khách hàng để trả tiền điện, tiền nước tìm ở đâu dễ nhất?","options":["Trên hóa đơn điện, nước cũ hoặc tin nhắn của công ty điện lực, cấp nước","Trên thẻ căn cước của bác","Trên thẻ ngân hàng của bác","Là số điện thoại của bác"],"correctChoice":0,"explanation":"Mỗi hộ có một mã khách hàng riêng, in trên hóa đơn hằng tháng."}', 'Bác tìm hóa đơn điện tháng trước và chép mã khách hàng vào sổ tay.', NULL, NULL, NULL, NULL, NULL, NULL, 0, UTC_TIMESTAMP(), UTC_TIMESTAMP());
INSERT IGNORE INTO lessons (lesson_no, title, group_no, body, quiz_json, next_step, video_url, video_type, video_filename, audio_url, audio_type, audio_filename, hidden, created_at, updated_at) VALUES (7, 'Nhận diện cuộc gọi giả danh cơ quan công an, tòa án', 5, 'Mục tiêu: Không để kẻ xấu giả danh cơ quan nhà nước hù dọa, lấy tiền qua điện thoại.

1. Dấu hiệu lừa đảo: người lạ gọi tự xưng công an, viện kiểm sát, tòa án hoặc cán bộ phường, nói bác liên quan đến rửa tiền, ma túy hay nợ cước điện thoại.

2. Họ bảo bác chuyển tiền vào "tài khoản an toàn" để điều tra: đây chắc chắn là lừa đảo.

3. Bác cần nhớ: công an và cơ quan nhà nước không điều tra và không yêu cầu chuyển tiền qua điện thoại. Nếu cần làm việc, cơ quan sẽ mời bác đến trụ sở.

4. Cách xử lý: cúp máy, báo cho con cháu, hoặc đến trụ sở công an phường gần nhất để báo.

Lưu ý an toàn: Công an và cơ quan nhà nước không điều tra và không yêu cầu chuyển tiền qua điện thoại.', '{"question":"Có người gọi điện tự xưng là công an, yêu cầu bác chuyển tiền vào một tài khoản để xác minh. Bác cần làm gì?","options":["Chuyển một ít tiền trước để chứng minh mình trong sạch","Đọc mã OTP để họ kiểm tra tài khoản","Cúp máy, không chuyển tiền, báo người nhà hoặc công an phường","Giữ máy và làm theo để khỏi bị bắt"],"correctChoice":2,"explanation":"Công an không yêu cầu người dân chuyển tiền hay đọc mã OTP qua điện thoại. Nếu cần làm việc, cơ quan sẽ mời bác đến trụ sở."}', 'Bác chia sẻ bài học này cho người thân, hàng xóm để cùng cảnh giác.', NULL, NULL, NULL, NULL, NULL, NULL, 0, UTC_TIMESTAMP(), UTC_TIMESTAMP());
INSERT IGNORE INTO lessons (lesson_no, title, group_no, body, quiz_json, next_step, video_url, video_type, video_filename, audio_url, audio_type, audio_filename, hidden, created_at, updated_at) VALUES (8, 'Bảo vệ mã OTP và tuyệt đối không bấm vào đường link lạ', 5, 'Mục tiêu: Giữ an toàn cho tài khoản ngân hàng và thông tin cá nhân.

1. Mã OTP là mã dùng một lần ngân hàng gửi về điện thoại, giống chìa khóa két tiền của bác. Không đọc mã OTP cho ai, kể cả người xưng là nhân viên ngân hàng.

2. Tin nhắn báo trúng thưởng, tặng quà kèm đường link lạ: không bấm vào đường link.

3. Nếu lỡ bấm vào đường link: thoát ra ngay, không nhập mật khẩu hay số điện thoại. Gọi ngay tổng đài ngân hàng (số in trên thẻ) để khóa thẻ.

Lưu ý an toàn: Ngân hàng không gọi điện hay nhắn tin xin mã OTP của bác.', '{"question":"Khi nhận được tin nhắn có mã OTP gửi về máy, bác được phép đọc mã này cho ai?","options":["Đọc cho nhân viên ngân hàng nếu họ gọi đến","Đọc cho người gọi báo bác được tặng quà","Không đọc cho ai, kể cả người xưng là nhân viên ngân hàng","Đọc cho người xưng là kỹ thuật viên mạng"],"correctChoice":2,"explanation":"Mã OTP là lớp bảo vệ cuối cùng khi chuyển tiền. Đọc mã OTP cho người khác là trao tiền cho kẻ gian."}', 'Bác xem hộp tin nhắn: tin lạ có đường link thì không bấm, chặn số gửi và báo cáo tin nhắn rác. Nếu đã bị lừa thì giữ lại tin nhắn làm bằng chứng.', NULL, NULL, NULL, NULL, NULL, NULL, 0, UTC_TIMESTAMP(), UTC_TIMESTAMP());
