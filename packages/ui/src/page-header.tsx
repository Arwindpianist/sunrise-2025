import * as React from "react"
import { cn } from "./lib/utils"

export interface PageHeaderProps {
  title: string
  description?: string
  children?: React.ReactNode
  className?: string
}

export function PageHeader({ title, description, children, className }: PageHeaderProps) {
  return (
    <div
      className={cn(
        "mb-6 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4",
        className
      )}
    >
      <div className="min-w-0 space-y-1">
        <h1 className="truncate text-[25px] font-bold leading-[1.15] tracking-[-0.03em] text-foreground sm:text-[26px]" title={title}>{title}</h1>
        {description ? (
          <p className="mt-[5px] max-w-reading text-sm leading-[1.4] text-muted-foreground">{description}</p>
        ) : null}
      </div>
      {children ? (
        <div className="flex shrink-0 flex-wrap items-center gap-2">{children}</div>
      ) : null}
    </div>
  )
}
