"use client"

import { useBrand } from "@repo/ui/brand-provider"
import { DateTimeLocalPicker } from "@/components/ui/date-time-picker"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import type { CreateEventForm } from "./types"

type Props = {
  value: CreateEventForm
  onChange: <K extends keyof CreateEventForm>(field: K, nextValue: CreateEventForm[K]) => void
  errors?: Record<string, string>
}

export default function EventDetailsStep({ value, onChange, errors = {} }: Props) {
  const isSunset = useBrand() === "sunset"

  return (
    <div className="grid gap-4">
      <div className="grid gap-2">
        <Label htmlFor="title">
          {isSunset ? "Notice title" : "Event title"}{" "}
          <span className="text-destructive" aria-hidden>
            *
          </span>
        </Label>
        <Input
          id="title"
          value={value.title}
          onChange={(event) => onChange("title", event.target.value)}
          placeholder={
            isSunset
              ? "Memorial service, celebration of life, family gathering..."
              : "Birthday dinner, team gathering, launch party..."
          }
          required
          aria-invalid={Boolean(errors.title)}
          aria-describedby={errors.title ? "title-error" : undefined}
        />
        {errors.title ? (
          <p id="title-error" className="text-sm text-destructive">
            {errors.title}
          </p>
        ) : null}
      </div>
      <div className="grid gap-2">
        <Label htmlFor="description">Description</Label>
        <Textarea
          id="description"
          value={value.description}
          onChange={(event) => onChange("description", event.target.value)}
          placeholder={
            isSunset
              ? "Service details, livestream link, flowers or donations, and anything guests should know."
              : "Add a short message recipients should know."
          }
        />
      </div>
      <div className="grid items-start gap-4 md:grid-cols-[minmax(0,5fr)_minmax(0,3fr)]">
        <div className="grid content-start gap-2">
          <Label htmlFor="event-date">
            {isSunset ? "Service date & time" : "Event date & time"}{" "}
            <span className="text-destructive" aria-hidden>
              *
            </span>
          </Label>
          <DateTimeLocalPicker
            id="event-date"
            value={value.eventDate}
            onChange={(next) => onChange("eventDate", next)}
            allowClear
          />
          {!value.eventDate ? (
            <p className="text-xs text-muted-foreground">
              Pick a date first. Hour and minute become available after a date is selected.
            </p>
          ) : null}
          {errors.eventDate ? (
            <p id="event-date-error" className="text-sm text-destructive" role="alert">
              {errors.eventDate}
            </p>
          ) : null}
        </div>
        <div className="grid content-start gap-2">
          <Label htmlFor="location">Location</Label>
          <span className="text-xs leading-4 text-muted-foreground">
            {isSunset ? "Chapel, hall, or livestream link" : "Address, venue, or virtual link"}
          </span>
          <Input
            id="location"
            className="h-10"
            value={value.location}
            onChange={(event) => onChange("location", event.target.value)}
            placeholder={isSunset ? "Chapel, memorial hall, or livestream link" : "Venue or virtual meeting link"}
          />
        </div>
      </div>
    </div>
  )
}
