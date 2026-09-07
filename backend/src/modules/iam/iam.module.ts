import { Module } from "@nestjs/common";
import { IamController } from "./iam.controller";
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtModule } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';
import { User } from './entities/user.entity';
import { AuthSession } from './entities/auth-session.entity';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { GoogleIdentityService } from './google-identity.service';
import type { EnvConfig } from '../../config/env.config';
import { ACCESS_SECONDS } from './auth-cookies';

@Module({
  imports: [
    TypeOrmModule.forFeature([User, AuthSession]),
    ThrottlerModule.forRoot([{ ttl: 60000, limit: 60 }]),
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<EnvConfig, true>) => ({
        secret: config.get('auth.jwtSecret', { infer: true }),
        signOptions: { algorithm: 'HS256', expiresIn: ACCESS_SECONDS, issuer: 'adma', audience: 'adma-web' },
        verifyOptions: { algorithms: ['HS256'], issuer: 'adma', audience: 'adma-web' },
      }),
    }),
  ],
  controllers: [IamController, AuthController],
  providers: [AuthService, GoogleIdentityService],
  exports: [AuthService],
})
export class IamModule {}
