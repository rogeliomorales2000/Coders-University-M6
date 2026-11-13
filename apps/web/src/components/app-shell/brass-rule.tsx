import { cn } from "@/lib/utils";

export function BrassRule({ className }: { className?: string }) {
  return (
    <div role="presentation" className={cn("brass-rule w-full", className)} />
  );
}
