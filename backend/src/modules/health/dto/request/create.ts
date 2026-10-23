import { createZodDto } from "nestjs-zod";
import z from "zod";

export const CreateSchema = z.object({
  name: z.string().trim().min(1, { message: 'Cần tên' })
});

export class CreateDto extends createZodDto(CreateSchema) {}

