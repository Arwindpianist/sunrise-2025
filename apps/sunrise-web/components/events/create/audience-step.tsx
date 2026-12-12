"use client"

import { Field } from "@/components/ui/field"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import type { ContactCategory, CreateEventForm } from "./types"

type Props = {
  categories: ContactCategory[]
  estimatedRecipients: number
  value: CreateEventForm
  onChange: <K extends keyof CreateEventForm>(field: K, nextValue: CreateEventForm[K]) => void
}

export default function AudienceStep({ categories, estimatedRecipients, value, onChange }: Props) {
  return (
    <div className="grid gap-4">
      <Field id="event-recipient-group" label="Recipient group">
        <Select
          value={value.categoryId}
          onValueChange={(nextValue) => onChange("categoryId", nextValue)}
        >
          <SelectTrigger id="event-recipient-group">
            <SelectValue placeholder="Choose who should receive this event" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All contacts</SelectItem>
            {categories.map((category) => (
              <SelectItem key={category.id} value={category.id}>
                <span className="flex items-center gap-2">
                  {category.color ? (
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{ backgroundColor: category.color }}
                      aria-hidden
                    />
                  ) : null}
                  {category.name}
                </span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
      <p className="text-sm text-muted-foreground">
        Estimated recipients: <span className="font-semibold">{estimatedRecipients}</span>
      </p>
    </div>
  )
}

