import { Outlet } from "react-router";
import { MobileNav } from "./mobile-nav";
import { Sidebar } from "./sidebar";

export function AppShell() {
  return (
    <div className="min-h-dvh">
      <a
        href="#conteudo"
        className="sr-only z-50 rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Pular para o conteúdo
      </a>

      <Sidebar className="fixed inset-y-0 left-0 z-30 hidden w-[248px] lg:flex" />

      <MobileNav />

      <main id="conteudo" className="lg:pl-[248px]">
        <div className="mx-auto w-full max-w-[1200px] px-4 pt-5 pb-24 sm:px-6 lg:px-10 lg:pt-8 lg:pb-16">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
