export interface AccessTokenPayload {
  sub: string; // userId
  email: string;
}

export interface RefreshTokenPayload {
  sub: string;
  email: string;
  jti: string; // RefreshToken jadvalidagi yozuv id'si (rotation uchun)
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}
