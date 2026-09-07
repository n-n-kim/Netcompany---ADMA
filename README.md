# ADMA — NestJS wireframe

Sign in/sign out setup, initial accounts, Google configuration and tests: [Authentication](docs/authentication.md).

Source code được chia thành đúng ba phần để có thể triển khai từng phần độc lập:

```text
ADMA/
├── frontend/                  # React 19 + Vite + Tailwind
│   ├── src/
│   ├── package.json
│   ├── vite.config.ts
│   └── .env.example
├── backend/                   # NestJS modular monolith
│   ├── src/
│   │   ├── clubs/            # vertical slice đã implement
│   │   ├── health/
│   │   ├── iam/              # module wireframe
│   │   ├── budget-plans/     # module wireframe
│   │   ├── events/           # module wireframe
│   │   └── expenses/         # module wireframe
│   ├── package.json
│   └── .env.example
├── database/                  # PostgreSQL độc lập
│   ├── migrations/
│   ├── seeds/
│   ├── docker-compose.yml
│   ├── typeorm.datasource.ts
│   ├── package.json
│   └── .env.example
├── package.json              # chỉ điều phối workspace
└── pnpm-workspace.yaml
```

Root `dev` và `build` vẫn chuyển tiếp tới `frontend`, đồng thời frontend build
ra `dist/` ở root. Vì vậy Figma Make vẫn có thể dùng entrypoint và artifact cũ
dù source đã được chia folder.

## Khởi tạo local

```powershell
Copy-Item frontend/.env.example frontend/.env
Copy-Item backend/.env.example backend/.env
Copy-Item database/.env.example database/.env
corepack pnpm install
```

Khởi động database và chuẩn bị schema:

```powershell
corepack pnpm db:up
corepack pnpm db:migrate
corepack pnpm db:seed
```

Chạy backend:

```powershell
corepack pnpm dev:backend
```

Chạy frontend trong terminal khác:

```powershell
corepack pnpm dev:frontend
```

- Frontend: `http://localhost:8443`
- API: `http://localhost:3001/api`
- Swagger: `http://localhost:3001/api/docs`
- PostgreSQL: `localhost:5432`

## Mock mode và API mode

Frontend mặc định dùng mock data cho các module nghiệp vụ. Đăng nhập luôn cần
backend và PostgreSQL, kể cả khi dùng mock mode:

```dotenv
VITE_DATA_SOURCE=mock
VITE_API_URL=/api
```

Đổi `VITE_DATA_SOURCE=api` để trang `/admin/clubs` dùng NestJS và PostgreSQL.
Các module khác hiện vẫn dùng mock; hãy chuyển từng vertical slice theo
[implementation-roadmap.md](docs/implementation-roadmap.md).

## Root scripts

- `dev` / `dev:frontend`: chạy frontend.
- `dev:backend`: chạy NestJS.
- `build`: build frontend cho Figma Make.
- `build:all`: build cả ba package.
- `typecheck`: typecheck cả ba package.
- `verify`: typecheck và build toàn workspace.
- `db:up`, `db:down`: bật/tắt PostgreSQL.
- `db:migrate`, `db:status`, `db:revert`, `db:seed`: quản lý schema và seed.

Chi tiết thiết kế nằm tại [architecture.md](docs/architecture.md). Các request
API mẫu nằm tại [backend/requests.http](backend/requests.http).

## Phạm vi hiện tại

Clubs là vertical slice chạy end-to-end đầu tiên: React → REST API → NestJS
service → TypeORM repository → PostgreSQL. Configuration, budget,
adjustment, events, expenses, reports và audit mới là module/controller
wireframe để bạn implement tiếp.

Authentication đã có email/mật khẩu, Google, JWT, refresh và logout thu hồi phiên.
Frontend lấy tên/role từ tài khoản đăng nhập. Phân quyền chi tiết theo role/club
chưa triển khai; xem [authentication.md](docs/authentication.md) để cấu hình và tạo tài khoản.
