// Kiểu dữ liệu user trả về từ backend (UserItemResponseDto)
export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: string;       // e.g. 'ADMIN', 'MEMBER'
  roleName: string;   // e.g. 'Quản trị viên'
  clubId: string | null;
  createdAt: string;
  updatedAt: string;
}

// Kiểu dữ liệu request body gửi lên POST /auth/login
export interface LoginBody {
  email: string;
  password: string;
}

// Kiểu dữ liệu response từ POST /auth/login (sau khi interceptor xử lý cookie)
// Backend trả về { message, data: { user } } — accessToken đã được bóc ra thành cookie
export interface LoginResponse {
  message: string;
  data: {
    user: AuthUser;
  };
}
