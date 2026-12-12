import * as React from "react"
import { cn } from "./lib/utils"

export interface EmptyStateProps {
  icon?: React.ReactNode
  title: string
  description?: string
  action?: React.ReactNode
  className?: string
}

export function EmptyState({ icon, title, description, action, className }: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-xl border border-border/80 bg-card px-6 py-12 text-center",
        className
      )}
    >
      {icon ? <div className="mb-4 text-muted-foreground [&_svg]:size-12">{icon}</div> : null}
      <h2 className="mb-2 text-lg font-medium text-foreground">{title}</h2>
      {description ? (
        <p className="mb-4 max-w-md text-sm text-muted-foreground sm:text-base">{description}</p>
      ) : null}
      {action}
    </div>
  )
}
