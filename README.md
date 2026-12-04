# nimbus-web – Nimbus Test Console

Client Next.js 16 + Tailwind CSS 4 để test toàn bộ luồng:
**Upload → Nimbus API (MinIO) → RabbitMQ → NimbusRAG worker → LightRAG (PostgreSQL)** và hỏi đáp.

| Tab | Chức năng |
|---|---|
| Upload | Kéo thả nhiều file, gắn RefName/RefKey. Tự chọn upload thường / multipart theo `upload-config` của BE, có tiến độ, huỷ, multipart upload 3 part song song |
| Files | Danh sách file trong Nimbus: lọc theo tên, trạng thái, RefName/RefKey; tải về; xoá |
| LightRAG | Trạng thái tài liệu (tự làm mới khi đang xử lý), xử lý lại tài liệu lỗi, hỏi đáp streaming có trích nguồn |

## Chạy

```bash
cp .env.example .env.local      # sửa URL / LIGHTRAG_API_KEY nếu khác
npm install
npm run dev                     # http://localhost:3000
# hoặc production: npm run build && npm run start
```

Cần chạy trước: `../ChatBotAI` (`docker compose up -d`) và `../NimbusRAG` (`docker compose up -d`).

## Proxy phía server

Trình duyệt chỉ gọi `/api/...` của chính Next.js:

- `/api/nimbus/*` → `NIMBUS_API_URL/api/*` (tránh CORS, stream cả upload lẫn download)
- `/api/rag/*` → `LIGHTRAG_URL/*` + header `X-API-Key` (key **không** lộ ra trình duyệt). Chỉ mở: `health`, `documents/paginated`, `documents/pipeline_status`, `documents/reprocess_failed`, `query`, `query/stream`.

Code: `src/lib/proxy.ts`, `src/app/api/*/[...path]/route.ts`.

## Cấu trúc

```
src/
├── app/
│   ├── api/nimbus/[...path]/route.ts   # proxy Nimbus API
│   ├── api/rag/[...path]/route.ts      # proxy LightRAG (allowlist + API key)
│   ├── layout.tsx, page.tsx, globals.css
├── components/
│   ├── Console.tsx      # header, health, tabs
│   ├── UploadPanel.tsx
│   ├── FilesPanel.tsx
│   ├── RagPanel.tsx     # danh sách tài liệu + chat
│   └── ui.tsx           # Button, Card, Badge, ProgressBar...
└── lib/
    ├── nimbus.ts        # client Nimbus API (upload thường / multipart)
    ├── rag.ts           # client LightRAG (đọc NDJSON của /query/stream)
    ├── proxy.ts, types.ts, format.ts
```

Chat hiện đọc NDJSON riêng của LightRAG. Khi có service agent, thay `rag.queryStream` bằng client AG-UI mà không cần sửa UI.
