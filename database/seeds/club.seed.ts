import type { DataSource } from "typeorm";

type ClubStatus = "ACTIVE" | "INACTIVE";

interface ClubSeedRecord {
  id: string;
  name: string;
  code: string;
  description: string;
  memberCount: number;
  status: ClubStatus;
}

export const CLUB_SEED_DATA: ClubSeedRecord[] = [
  {
    id: "00000000-0000-4000-8000-000000000001",
    name: "Badminton Club",
    code: "BAD",
    description: "Competitive and recreational badminton activities",
    memberCount: 24,
    status: "ACTIVE",
  },
  {
    id: "00000000-0000-4000-8000-000000000002",
    name: "Football Club",
    code: "FBL",
    description: "Weekly football matches and tournaments",
    memberCount: 32,
    status: "ACTIVE",
  },
  {
    id: "00000000-0000-4000-8000-000000000003",
    name: "Music Club",
    code: "MUS",
    description: "Musical performances and workshops",
    memberCount: 18,
    status: "ACTIVE",
  },
  {
    id: "00000000-0000-4000-8000-000000000004",
    name: "Photography Club",
    code: "PHO",
    description: "Photography workshops and exhibitions",
    memberCount: 15,
    status: "ACTIVE",
  },
  {
    id: "00000000-0000-4000-8000-000000000005",
    name: "Gaming Club",
    code: "GAM",
    description: "Competitive and casual gaming events",
    memberCount: 20,
    status: "ACTIVE",
  },
  {
    id: "00000000-0000-4000-8000-000000000006",
    name: "Art Club",
    code: "ART",
    description: "Visual arts workshops and exhibitions",
    memberCount: 16,
    status: "ACTIVE",
  },
  {
    id: "00000000-0000-4000-8000-000000000007",
    name: "Robotics Club",
    code: "ROB",
    description: "Robotics building and programming competitions",
    memberCount: 14,
    status: "ACTIVE",
  },
  {
    id: "00000000-0000-4000-8000-000000000008",
    name: "Science Club",
    code: "SCI",
    description: "Science experiments and STEM outreach",
    memberCount: 22,
    status: "ACTIVE",
  },
];

export async function seedClubs(dataSource: DataSource): Promise<number> {
  // Seed UUIDs belong to new rows only; an existing club keeps its database id.
  await dataSource.transaction(async (manager) => {
    for (const club of CLUB_SEED_DATA) {
      await manager.query(
        `
          INSERT INTO "clubs"
            ("id", "name", "code", "description", "member_count", "status")
          VALUES ($1, $2, $3, $4, $5, $6)
          ON CONFLICT ("code") DO UPDATE SET
            "name" = EXCLUDED."name",
            "description" = EXCLUDED."description",
            "member_count" = EXCLUDED."member_count",
            "status" = EXCLUDED."status",
            "updated_at" = NOW()
        `,
        [
          club.id,
          club.name,
          club.code,
          club.description,
          club.memberCount,
          club.status,
        ],
      );
    }
  });

  return CLUB_SEED_DATA.length;
}
