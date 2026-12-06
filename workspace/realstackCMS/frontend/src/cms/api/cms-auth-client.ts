import { cmsGet, cmsSend } from './client-base';

export interface AuthUser {
  id: string;
  email: string;
  displayName: string;
  roleSlug: string;
  accountStatus: string;
  hasPassword: boolean;
  createdAt: string;
}

export interface MeResponse {
  user: AuthUser | null;
  scopes: string[];
  rowRules: Record<string, unknown> | null;
  fieldRules: Record<string, unknown> | null;
}

export interface AuthStatus {
  hasUsers: boolean;
  registrationOpen: boolean;
  oidcConfigured: boolean;
}

export interface SessionInfo {
  authenticated: boolean;
  user: AuthUser | null;
}

export interface Member {
  id: string;
  userId: string;
  siteId: string;
  roleSlug: string;
  rowRules: Record<string, unknown>;
  fieldRules: Record<string, unknown>;
}

/** Client auth : sessions (login/refresh/logout/me), OIDC, invitations et membres (RBAC par site). */
export const cmsAuth = {
  status: (signal?: AbortSignal) => cmsGet<AuthStatus>('/api/v1/auth/status', signal),
  session: (signal?: AbortSignal) => cmsGet<SessionInfo>('/api/v1/auth/session', signal),
  login: (email: string, password: string, signal?: AbortSignal) =>
    cmsSend<{ user: AuthUser; accessToken: string }>('POST', '/api/v1/auth/login', { email, password }, signal),
  register: (body: { email: string; displayName: string; password: string; invitationToken?: string }, signal?: AbortSignal) =>
    cmsSend('POST', '/api/v1/auth/register', body, signal),
  refresh: (signal?: AbortSignal) => cmsSend('POST', '/api/v1/auth/refresh', {}, signal),
  logout: (signal?: AbortSignal) => cmsSend('POST', '/api/v1/auth/logout', {}, signal),
  me: (signal?: AbortSignal) => cmsGet<MeResponse>('/api/v1/auth/me', signal),
  oidcLogin: (signal?: AbortSignal) => cmsGet<{ authorizationUrl: string }>('/api/v1/auth/oidc/login', signal),
  createInvitation: (body: { email: string; siteId?: string | null; roleSlug: string }, signal?: AbortSignal) =>
    cmsSend('POST', '/api/v1/admin/invitations', body, signal),
  listMembers: (siteSlug: string, signal?: AbortSignal) =>
    cmsGet<{ items: Member[] }>(`/api/v1/admin/sites/${siteSlug}/members`, signal),
  upsertMember: (siteSlug: string, body: { userId: string; roleSlug: string; rowRules?: Record<string, unknown>; fieldRules?: Record<string, unknown> }, signal?: AbortSignal) =>
    cmsSend('POST', `/api/v1/admin/sites/${siteSlug}/members`, body, signal),
  deleteMember: (siteSlug: string, memberId: string, signal?: AbortSignal) =>
    cmsSend('DELETE', `/api/v1/admin/sites/${siteSlug}/members/${memberId}`, undefined, signal),
  updateProfile: (body: Record<string, unknown>) => cmsSend('PATCH', '/api/v1/auth/me', body),
  changePassword: (body: { currentPassword: string; newPassword: string }) => cmsSend('POST', '/api/v1/auth/change-password', body),
  forgotPassword: (email: string) => cmsSend('POST', '/api/v1/auth/forgot-password', { email }),
  resetPassword: (body: Record<string, unknown>) => cmsSend('POST', '/api/v1/auth/reset-password', body),
  sessions: (signal?: AbortSignal) => cmsGet<{ items: { id: string; createdAt: string; lastSeenAt?: string; current?: boolean }[] }>('/api/v1/auth/me/sessions', signal),
  revokeSession: (id: string) => cmsSend('DELETE', `/api/v1/auth/me/sessions/${id}`, undefined),
  revokeOtherSessions: () => cmsSend('DELETE', '/api/v1/auth/me/sessions?keepCurrent=true', undefined),
};
