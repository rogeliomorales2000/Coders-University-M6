export interface ApiKeyItem {
  id: string;
  name: string | null;
  keyPrefix: string | null;
  createdAt: string;
  expiresAt: string;
  revokedAt: string | null;
  lastUsedAt: string | null;
  status: "active" | "revoked" | "expired";
}

export interface ApiKeyListResponse {
  data: ApiKeyItem[];
}

export interface ApiKeyCreated {
  id: string;
  name: string | null;
  keyPrefix: string | null;
  createdAt: string;
  expiresAt: string;
  secret: string;
}
