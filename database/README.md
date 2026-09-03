# ADMA Database

This folder owns PostgreSQL infrastructure, migration history, and repeatable
seed data. It is independent from the NestJS source in `../backend`.

From the repository root:

```powershell
Copy-Item database/.env.example database/.env
corepack pnpm db:up
corepack pnpm db:migrate
corepack pnpm db:seed
corepack pnpm db:status
```

Use `corepack pnpm db:revert` to revert the latest migration and
`corepack pnpm db:down` to stop local PostgreSQL. TypeORM synchronization is
disabled; committed migrations are the only supported schema-change path.

Structure:

```text
database/
├── docker-compose.yml
├── typeorm.datasource.ts
├── migrations/
├── seeds/
├── package.json
└── .env.example
```
