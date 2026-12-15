import { Navigate, RouterProvider, createBrowserRouter } from "react-router";
import { AppShell } from "@/components/app-shell/app-shell";
import { NotFoundRoute } from "@/routes/not-found-page";
import { RouteErrorPage } from "@/routes/route-error-page";

function RouteLoading() {
  return (
    <div
      className="grid min-h-dvh place-items-center bg-background"
      role="status"
      aria-live="polite"
    >
      <div className="text-center">
        <span className="inline-block size-5 animate-spin rounded-full border-2 border-muted border-t-primary" />
        <p className="mt-3 font-mono text-[11px] text-muted-foreground">
          Carregando
        </p>
      </div>
    </div>
  );
}

export const router = createBrowserRouter([
  {
    path: "/login",
    lazy: async () => {
      const { LoginPage } = await import("@/routes/login-page");
      return { Component: LoginPage };
    },
    errorElement: <RouteErrorPage />,
    HydrateFallback: RouteLoading,
  },
  {
    path: "/register",
    lazy: async () => {
      const { RegisterPage } = await import("@/routes/register-page");
      return { Component: RegisterPage };
    },
    errorElement: <RouteErrorPage />,
    HydrateFallback: RouteLoading,
  },
  {
    path: "/chat",
    lazy: async () => {
      const { ChatGlobalRoute } = await import("@/routes/chat-route");
      return { Component: ChatGlobalRoute };
    },
    errorElement: <RouteErrorPage />,
    HydrateFallback: RouteLoading,
  },
  {
    path: "/personal-ai",
    lazy: async () => {
      const { PersonalAiRoute } = await import("@/routes/personal-ai-page");
      return { Component: PersonalAiRoute };
    },
    errorElement: <RouteErrorPage />,
    HydrateFallback: RouteLoading,
  },
  {
    path: "/",
    element: <AppShell />,
    errorElement: <RouteErrorPage />,
    HydrateFallback: RouteLoading,
    children: [
      {
        index: true,
        element: <Navigate to="/agents" replace />,
      },
      {
        path: "agents",
        lazy: async () => {
          const { AgentsListPage } = await import("@/routes/agents-list-page");
          return { Component: AgentsListPage };
        },
      },
      {
        path: "agents/new",
        lazy: async () => {
          const { AgentCreatePage } =
            await import("@/routes/agent-create-page");
          return { Component: AgentCreatePage };
        },
      },
      {
        path: "agents/:id",
        lazy: async () => {
          const { AgentDetailPage } =
            await import("@/routes/agent-detail-page");
          return { Component: AgentDetailPage };
        },
      },
      {
        path: "agents/:id/edit",
        lazy: async () => {
          const { AgentEditPage } = await import("@/routes/agent-edit-page");
          return { Component: AgentEditPage };
        },
      },
      {
        path: "agents/:id/configs/new",
        lazy: async () => {
          const { AgentConfigCreatePage } =
            await import("@/routes/agent-config-create-page");
          return { Component: AgentConfigCreatePage };
        },
      },
      {
        path: "agents/3d",
        lazy: async () => {
          const { Agents3DPage } = await import("@/routes/agents-3d-page");
          return { Component: Agents3DPage };
        },
      },
      {
        path: "mcp",
        lazy: async () => {
          const { McpListPage } = await import("@/routes/mcp-list-page");
          return { Component: McpListPage };
        },
      },
      {
        path: "rag",
        lazy: async () => {
          const { RagPage } = await import("@/routes/rag-page");
          return { Component: RagPage };
        },
      },
      {
        path: "api-keys",
        lazy: async () => {
          const { ApiKeysPage } = await import("@/routes/api-keys-page");
          return { Component: ApiKeysPage };
        },
      },
      {
        path: "*",
        element: <NotFoundRoute />,
      },
    ],
  },
]);

export function Router() {
  return <RouterProvider router={router} />;
}
