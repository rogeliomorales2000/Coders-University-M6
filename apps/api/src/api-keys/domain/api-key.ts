export type ApiKeyRecord = {
  id: string;
  userId: string;
  name: string | null;
  keyHash: string;
  keyPrefix: string | null;
  createdAt: Date;
  expiresAt: Date;
  revokedAt: Date | null;
  lastUsedAt: Date | null;
};

export type ApiKeyListItem = {
  id: string;
  name: string | null;
  keyPrefix: string | null;
  createdAt: Date;
  expiresAt: Date;
  revokedAt: Date | null;
  lastUsedAt: Date | null;
};
