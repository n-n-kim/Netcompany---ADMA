import { PipeTransform, ArgumentMetadata, BadRequestException, Injectable } from '@nestjs/common';
import { ZodSchema } from 'zod';

@Injectable()
export class ZodValidationPipe implements PipeTransform {
  transform(value: unknown, metadata: ArgumentMetadata) {
    const metatype = metadata.metatype as any;
    // Hỗ trợ cả ZodSchema tĩnh từ nestjs-zod (metatype.schema) và custom (metatype.zodSchema)
    const schema: ZodSchema | undefined = metatype?.schema || metatype?.zodSchema;
    if (!schema) return value;
    const result = schema.safeParse(value);
    if (!result.success) {
      throw new BadRequestException({
        message: 'Bad Request Error',
        errors: result.error.flatten(),
      });
    }
    return result.data;
  }
}
