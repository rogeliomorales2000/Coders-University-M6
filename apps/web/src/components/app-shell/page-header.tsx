import type { ReactNode } from "react";

interface PageHeaderProps {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
  eyebrow?: ReactNode;
}

export function PageHeader({
  title,
  description,
  actions,
  eyebrow,
}: PageHeaderProps) {
  return (
    <header className="mb-6">
      {eyebrow ? <div className="mb-2">{eyebrow}</div> : null}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-display text-[32px] leading-[1.05] text-foreground sm:text-[36px]">
            {title}
          </h1>
          {description ? (
            <div className="mt-1.5 max-w-[72ch] text-[13px] text-muted-foreground">
              {description}
            </div>
          ) : null}
        </div>
        {actions ? (
          <div className="flex flex-wrap items-center gap-2">{actions}</div>
        ) : null}
      </div>
      <div className="brass-rule mt-4" role="presentation" />
    </header>
  );
}
