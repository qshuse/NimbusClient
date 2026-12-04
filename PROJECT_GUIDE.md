# nimbus-web — hướng dẫn đọc lại và chạy

## Vai trò

`nimbus-web` là giao diện Next.js để thử toàn bộ luồng Nimbus: upload file, xem/xóa file, theo dõi LightRAG và chat có trích dẫn nguồn. Trình duyệt chỉ gọi các API proxy của Next.js; API key LightRAG được dùng phía server.

```text
Browser → Next.js :3000
             ├── /api/nimbus/* → ChatBotAI API :5112
             └── /api/rag/*    → LightRAG :9621
```

## Cấu trúc chính

- `src/components/Console.tsx`: header, health check và tabs.
- `src/components/UploadPanel.tsx`: upload direct/multipart.
- `src/components/FilesPanel.tsx`: danh sách, download, delete file Nimbus.
- `src/components/RagPanel.tsx`: trạng thái document và chat.
- `src/app/api/nimbus/[...path]/route.ts`: proxy tới Nimbus API.
- `src/app/api/rag/[...path]/route.ts`: proxy LightRAG với allowlist.
- `src/lib/nimbus.ts`, `src/lib/rag.ts`: client gọi API từ UI.

## Cấu hình

`.env.local` được Git bỏ qua. Nếu máy mới chưa có file này, tạo từ mẫu:

```bash
cp .env.example .env.local
```

Cấu hình các biến trong `.env.local`:

- `NIMBUS_API_URL`: base URL của Nimbus API, mặc định local là `http://localhost:5112`.
- `LIGHTRAG_URL`: base URL của LightRAG, mặc định local là `http://localhost:9621`.
- `LIGHTRAG_API_KEY`: key server-side; phải khớp với cấu hình LightRAG.

Không commit `.env.local` hoặc ghi giá trị secret vào tài liệu.

## Chạy chế độ development

Khởi động `ChatBotAI` và `NimbusRAG` trước, sau đó:

```bash
cd ~/nimbus-web
npm install
npm run dev
```

Mở <http://localhost:3000>.

## Build và chạy production local

```bash
cd ~/nimbus-web
npm install
npm run build
npm run start
```

Production server mặc định dùng cổng `3000`. Nếu cổng đã được dùng, dừng server Next.js cũ trước khi chạy lại.

## Chạy bằng Docker trên server

Repo có `Dockerfile` và `docker-compose.yml`. Compose nối container web vào network external `nimbus_default`, do stack `ChatBotAI` tạo. Trên server, truyền env file ngoài repo:

```bash
NIMBUS_WEB_ENV_FILE=/etc/django/nimbus-web.env docker compose up -d --build
```

Jenkinsfile trong repo này chỉ deploy web sau khi network và các service phụ thuộc đã sẵn sàng. Xem `ChatBotAI/DEPLOYMENT.md` để biết cách cấu hình ba pipeline và tên env files.

## Kết nối backend

- Nimbus API: <http://localhost:5112/swagger>
- LightRAG: <http://localhost:9621>
- RabbitMQ/worker xử lý nền: cần stack `ChatBotAI` và `NimbusRAG` hoạt động.

`/api/rag/*` chỉ proxy các route được allowlist; thay đổi danh sách route cần xem `src/lib/proxy.ts` và route handler tương ứng.

Quy ước branch/commit xem trong [`CONTRIBUTING.md`](CONTRIBUTING.md).
