import { apiRequest } from "@/lib/api-client";

export interface AuthUser {
  id: string;
  email: string;
  createdAt?: string;
}

export async function loginApi(input: {
  email: string;
  password: string;
}): Promise<AuthUser> {
  return apiRequest<AuthUser>("/auth/login", {
    method: "POST",
    body: input,
  });
}

export async function registerApi(input: {
  email: string;
  password: string;
}): Promise<AuthUser> {
  return apiRequest<AuthUser>("/auth/register", {
    method: "POST",
    body: input,
  });
}

export async function logoutApi(): Promise<void> {
  await apiRequest<void>("/auth/logout", {
    method: "POST",
  });
}
