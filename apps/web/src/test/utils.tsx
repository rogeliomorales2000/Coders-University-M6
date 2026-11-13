import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import type { ReactElement, ReactNode } from "react";
import {
  RouterProvider,
  createMemoryRouter,
  type RouteObject,
} from "react-router";

export function createTestQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity, staleTime: 0 },
      mutations: { retry: false },
    },
  });
}

interface RenderOptions {
  route?: string;
  routes?: RouteObject[];
}

export function renderWithRouter(
  element: ReactElement,
  { route = "/", routes }: RenderOptions = {},
) {
  const queryClient = createTestQueryClient();
  const router = createMemoryRouter(routes ?? [{ path: "*", element }], {
    initialEntries: [route],
  });

  const result = render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );

  return { ...result, queryClient, router };
}

export function TestProviders({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={createTestQueryClient()}>
      {children}
    </QueryClientProvider>
  );
}
