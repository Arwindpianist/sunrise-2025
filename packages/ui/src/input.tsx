import * as React from "react"

import { cn } from "./lib/utils"

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "file:text-foreground placeholder:text-muted-foreground selection:bg-primary selection:text-primary-foreground border-input flex min-h-[42px] w-full min-w-0 rounded-lg border bg-[var(--color-field)] px-3 py-2.5 text-base shadow-xs transition-[color,box-shadow] duration-[var(--motion-duration-fast)] outline-none file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50",
        "focus-visible:border-primary focus-visible:shadow-[0_0_0_2px_var(--color-brand-soft-strong)]",
        "aria-invalid:ring-destructive/20 aria-invalid:border-destructive",
        className
      )}
      {...props}
    />
  )
}

export { Input }
