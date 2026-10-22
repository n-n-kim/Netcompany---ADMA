import { SetMetadata } from "@nestjs/common";
import { CookieOptions } from "express";

export const COOKIES_PARAMS = "COOKIES_PARAMS";

export interface CookieParam {
  name: string;
  options?: CookieOptions;
}

export const Cookies = (...cookies: CookieParam[]) => SetMetadata(COOKIES_PARAMS, cookies);

