import * as React from "react"
import { Label } from "./label"
import { cn } from "./lib/utils"

export interface FieldProps {
  id: string
  label: string
  required?: boolean
  helper?: string
  error?: string
  className?: string
  children: React.ReactNode
}

export function Field({ id, label, required, helper, error, className, children }: FieldProps) {
  const helperId = helper ? `${id}-helper` : undefined
  const errorId = error ? `${id}-error` : undefined
  const describedBy = [errorId, helperId].filter(Boolean).join(" ") || undefined

  return (
    <div className={cn("space-y-2", className)}>
      <Label htmlFor={id}>
        {label}
        {required ? (
          <span className="text-destructive" aria-hidden="true">
            *
          </span>
        ) : null}
        {required ? <span className="sr-only"> (required)</span> : null}
      </Label>
      {React.isValidElement(children) &&
      (children.type as { displayName?: string; name?: string })?.displayName !== "Select" &&
      (children.type as { name?: string })?.name !== "Select"
        ? React.cloneElement(children as React.ReactElement<Record<string, unknown>>, {
            id,
            required,
            "aria-invalid": Boolean(error) || undefined,
            "aria-describedby": describedBy,
          })
        : children}
      {helper && !error ? (
        <p id={helperId} className="text-sm text-muted-foreground">
          {helper}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  )
}
