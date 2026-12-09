import type { Metadata } from "next"
import HomePageClient from "@/components/public/home-page-client"
import { buildBrandHomeMetadata } from "@/lib/brand-page-metadata"

export async function generateMetadata(): Promise<Metadata> {
  return buildBrandHomeMetadata()
}

export default function HomePage() {
  return <HomePageClient />
}