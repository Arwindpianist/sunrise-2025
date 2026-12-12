import type { ComponentProps } from "react"

import { cn } from "./lib/utils"

function Skeleton({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="skeleton"
      className={cn("rounded-md bg-muted motion-safe:animate-pulse motion-reduce:opacity-70", className)}
      {...props}
    />
  )
}

export { Skeleton }
