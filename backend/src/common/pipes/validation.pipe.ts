import { PipeTransform, ArgumentMetadata, BadRequestException, Injectable } from '@nestjs/common';
import { ZodSchema } from 'zod';

@Injectable()
export class ZodValidationPipe implements PipeTransform {
  transform(value: unknown, metadata: ArgumentMetadata) {
    const metatype = metadata.metatype as any;
    const schema: ZodSchema | undefined = metatype?.schema || metatype?.zodSchema;
    if (!schema) return value;
    const result = schema.safeParse(value);
    if (!result.success) {
      const first = (result.error as any).issues[0];
      throw new BadRequestException(
        first.message
      );
    }
    return result.data;
  }
}

