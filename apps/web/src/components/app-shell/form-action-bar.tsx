import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface FormActionBarProps {
  children: ReactNode;
  className?: string;
}

export function FormActionBar({ children, className }: FormActionBarProps) {
  return (
    <div
      className={cn(
        "safe-bottom sticky bottom-0 z-20 -mx-4 mt-6 flex flex-col-reverse gap-2 border-t border-border bg-background/95 px-4 pt-3 backdrop-blur sm:-mx-6 sm:flex-row sm:justify-end sm:px-6 lg:static lg:mx-0 lg:border-0 lg:bg-transparent lg:px-0 lg:pt-0 lg:backdrop-blur-none",
        className,
      )}
    >
      {children}
    </div>
  );
}
