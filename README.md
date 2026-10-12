# ADMA Structure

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
└── package.json              # chỉ điều phối workspace
```

## Phạm vi hiện tại

Clubs là vertical slice chạy end-to-end đầu tiên: React → REST API → NestJS
service → TypeORM repository → PostgreSQL. IAM, configuration, budget,
adjustment, events, expenses, reports và audit mới là module/controller
wireframe để bạn implement tiếp.

Authentication và authorization thật chưa được triển khai. Role switcher trên
frontend hiện chỉ phục vụ prototype; backend guard phải được bổ sung trước khi
đưa lên production.
