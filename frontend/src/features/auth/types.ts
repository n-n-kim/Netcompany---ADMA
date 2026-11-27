// User data type returned from backend (UserItemResponseDto)
export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role?: string;
  roleName: 'SYSTEM_ADMIN' | 'CHAIRMAN' | 'FINANCIAL_CONTROLLER' | 'CLUB_OWNER' | 'CONTRIBUTOR';
  clubId: string | null;
  clubName: string | null;
  isActive: boolean;
  googleLinked: boolean;
  createdAt: string;
  updatedAt: string;
}

// Request body type for POST /auth/login
export interface LoginBody {
  email: string;
  password: string;
}

// Response type from POST /auth/login (after cookie interceptor processing)
// Backend returns { message, data: { user } } — accessToken extracted to httpOnly cookie
export interface LoginResponse {
  message: string;
  data: {
    user: AuthUser;
  };
}
