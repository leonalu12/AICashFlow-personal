const API_BASE =
  import.meta.env.VITE_MOBILE_API_URL ||
  import.meta.env.VITE_API_URL ||
  "http://localhost:3001";

import { getAuthHeaders } from "../lib/auth";

export type MobileSessionStatus =
  | "WAITING"
  | "UPLOADED"
  | "EXTRACTING"
  | "DONE"
  | "FAILED"
  | "EXPIRED";

export interface CreateSessionResp {
  sessionId: string;
  token: string;
  expiresIn: number; // seconds
}

export interface RefreshTokenResp {
  token: string;
  expiresIn: number; // seconds
}

export interface SessionStatusResp {
  status: MobileSessionStatus;
  fileName?: string;

  // ✅ 建议后端直接返回 extracted（结构同 /api/extract 的 json.data.extracted）
  extracted?: any;

  // 可选：失败原因
  error?: string;
}

export async function createMobileUploadSession() {
  const headers = await getAuthHeaders();

  const res = await fetch(`${API_BASE}/api/mobile-upload/sessions`, {
    method: "POST",
    headers
  });
  if (!res.ok) throw new Error(await res.text());

  const json = await res.json();

  return {
    sessionId: json?.data?.sessionId,
    token: json?.data?.token,
    expiresInSec: json?.data?.sessionExpiresInSec,
  };
}

export async function refreshMobileUploadToken(sessionId: string) {
  const headers = await getAuthHeaders();

  const res = await fetch(`${API_BASE}/api/mobile-upload/sessions/${encodeURIComponent(sessionId)}/refresh-token`, {
    method: "POST",
    headers
  });
  if (!res.ok) throw new Error(await res.text());

  const json = await res.json();
  return {
    token: json?.data?.token,
    expiresInSec: json?.data?.sessionExpiresInSec,
  };
}

export async function getMobileUploadSessionStatus(sessionId: string) {
  const headers = await getAuthHeaders();

  const res = await fetch(`${API_BASE}/api/mobile-upload/sessions/${encodeURIComponent(sessionId)}/status`, {
    headers
  });
  if (!res.ok) throw new Error(await res.text());

  const json = await res.json();

  return {
    status: json?.data?.sessionStatus || "UNKNOWN",
    extracted: json?.data?.result?.extracted,
    fileUrl: json?.data?.fileUrl,  // 添加 fileUrl
  };
}

