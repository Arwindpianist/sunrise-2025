"use client"

import { useBrand } from "@repo/ui/brand-provider"
import DateClashPicker from "./date-clash-picker"
import { Field } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import type { AcceptedSuggestion, CreateEventForm } from "./types"

type Props = {
  accepted: AcceptedSuggestion | null
  onAccept: (accepted: AcceptedSuggestion | null) => void
  value: CreateEventForm
  onChange: <K extends keyof CreateEventForm>(field: K, nextValue: CreateEventForm[K]) => void
  errors?: Record<string, string>
  demo?: boolean
}

export default function EventDetailsStep({ value, onChange, errors = {}, accepted, onAccept, demo = false }: Props) {
  const isSunset = useBrand() === "sunset"

  return (
    <div className="grid gap-4">
      <Field id="title" label={isSunset ? "Notice title" : "Event title"} required error={errors.title}>
        <Input
          value={value.title}
          onChange={(event) => onChange("title", event.target.value)}
          placeholder={
            isSunset
              ? "Memorial service, celebration of life, family gathering..."
              : "Birthday dinner, team gathering, launch party..."
          }
          autoComplete="off"
        />
      </Field>
      <Field id="description" label="Description">
        <Textarea
          value={value.description}
          onChange={(event) => onChange("description", event.target.value)}
          placeholder={
            isSunset
              ? "Service details, livestream link, flowers or donations, and anything guests should know."
              : "Add a short message recipients should know."
          }
        />
      </Field>
      <Field
          id="location"
          label="Location"
          helper={isSunset ? "Chapel, hall, or livestream link" : "Address, venue, or virtual link"}
        >
          <Input
            className="h-10"
            value={value.location}
            onChange={(event) => onChange("location", event.target.value)}
            placeholder={isSunset ? "Chapel, memorial hall, or livestream link" : "Venue or virtual meeting link"}
            autoComplete="street-address"
          />
        </Field>
      <div className="border-t pt-5">
        <DateClashPicker
          title={value.title}
          value={value.eventDate}
          audience={value.categoryId || "all"}
          accepted={accepted}
          error={errors.eventDate}
          onChange={(next) => onChange("eventDate", next)}
          onAccept={onAccept}
          demo={demo}
        />
      </div>
    </div>
  )
}
