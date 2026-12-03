import type { BrandId } from "@repo/shared-types"
import { emailTemplates } from "@/components/email-templates"
import { telegramTemplates } from "@/components/telegram-templates"
import { discordTemplates } from "@/components/discord-templates"
import { slackTemplates } from "@/components/slack-templates"
import { memorialEmailTemplates } from "@/components/memorial-email-templates"
import { memorialTelegramTemplates } from "@/components/memorial-telegram-templates"
import { memorialDiscordTemplates } from "@/components/memorial-discord-templates"
import { memorialSlackTemplates } from "@/components/memorial-slack-templates"

export type TemplateChannel = "email" | "telegram" | "discord" | "slack"

type TemplateMeta = {
  key: string
  label: string
}

const sunriseChannelTemplates: Record<TemplateChannel, TemplateMeta[]> = {
  email: emailTemplates.map((template) => ({ key: template.key, label: template.label })),
  telegram: telegramTemplates.map((template) => ({ key: template.key, label: template.label })),
  discord: discordTemplates.map((template) => ({ key: template.key, label: template.label })),
  slack: slackTemplates.map((template) => ({ key: template.key, label: template.label })),
}

const sunsetChannelTemplates: Record<TemplateChannel, TemplateMeta[]> = {
  email: memorialEmailTemplates.map((template) => ({ key: template.key, label: template.label })),
  telegram: memorialTelegramTemplates.map((template) => ({ key: template.key, label: template.label })),
  discord: memorialDiscordTemplates.map((template) => ({ key: template.key, label: template.label })),
  slack: memorialSlackTemplates.map((template) => ({ key: template.key, label: template.label })),
}

const channelTemplatesByBrand: Record<BrandId, Record<TemplateChannel, TemplateMeta[]>> = {
  sunrise: sunriseChannelTemplates,
  sunset: sunsetChannelTemplates,
}

export function getTemplatesByChannel(channel: TemplateChannel, brand: BrandId = "sunrise") {
  return channelTemplatesByBrand[brand][channel]
}

export function getEmailTemplateSet(brand: BrandId = "sunrise") {
  return brand === "sunset" ? memorialEmailTemplates : emailTemplates
}

export function getTelegramTemplateSet(brand: BrandId = "sunrise") {
  return brand === "sunset" ? memorialTelegramTemplates : telegramTemplates
}

export function getDiscordTemplateSet(brand: BrandId = "sunrise") {
  return brand === "sunset" ? memorialDiscordTemplates : discordTemplates
}

export function getSlackTemplateSet(brand: BrandId = "sunrise") {
  return brand === "sunset" ? memorialSlackTemplates : slackTemplates
}
