import { SetMetadata } from "@nestjs/common";

export const BYPASS_RESPONSE_INTERCEPTOR = "BYPASS_RESPONSE_INTERCEPTOR";

export const BypassResponseInterceptor = () => SetMetadata(BYPASS_RESPONSE_INTERCEPTOR, true);

