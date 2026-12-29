"use client"

import {
  Sidebar,
  SidebarProvider,
  SidebarRail,
  SidebarTrigger,
} from "@/components/ui/sidebar"
import { DashboardNav } from "@/components/dashboard-nav"
import { DashboardRouteTitle } from "@/components/dashboard-route-title"
import { useBrand } from "@repo/ui/brand-provider"

function DashboardBrandWordmark() {
  const brand = useBrand()
  return (
    <span className="shrink-0 text-sm font-[750] text-primary">
      {brand === "sunset" ? "Sunset" : "Sunrise"}
    </span>
  )
}

export function DashboardShell({ children }: { children: React.ReactNode }) {
  return (
    <SidebarProvider defaultOpen>
      <a
        href="#dashboard-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-background focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:text-foreground focus:shadow-md focus:outline-none focus:ring-2 focus:ring-ring"
      >
        Skip to main content
      </a>
      <Sidebar
        collapsible="icon"
        variant="floating"
        className="border-r-0"
      >
        <DashboardNav />
      </Sidebar>
      <SidebarRail />
      {/* Div (not <main>): root layout already wraps the app in <main>. */}
      <div
        data-slot="sidebar-inset"
        className="relative flex min-h-svh w-full min-w-0 flex-1 flex-col bg-background"
      >
        <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-3 border-b border-border bg-card px-3 sm:px-4">
          <SidebarTrigger className="-ml-0.5 md:flex" />
          <div className="min-w-0 flex-1">
            <div className="min-w-0 text-sm text-muted-foreground">
              <DashboardRouteTitle />
            </div>
          </div>
          <DashboardBrandWordmark />
        </header>
        <div
          id="dashboard-content"
          tabIndex={-1}
          className="flex min-h-0 flex-1 flex-col overflow-x-hidden overflow-y-auto outline-none"
        >
          {children}
        </div>
      </div>
    </SidebarProvider>
  )
}
