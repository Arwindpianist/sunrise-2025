import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { AlertTriangle, Clock, Wrench } from "lucide-react"
import { resolveEffectiveBrandId } from "@/lib/request-brand"

export default async function MaintenancePage() {
  const isSunset = (await resolveEffectiveBrandId("sunrise")) === "sunset"

  return (
    <div
      className={
        isSunset
          ? "flex min-h-screen items-center justify-center bg-background p-4"
          : "flex min-h-screen items-center justify-center bg-gradient-to-br from-orange-50 via-rose-50 to-amber-50 p-4"
      }
    >
      <div className="w-full max-w-md">
        <Card className={isSunset ? "sunset-panel border-2 border-border shadow-lg" : "border-2 border-orange-200 shadow-lg"}>
          <CardHeader className="pb-4 text-center">
            <div
              className={
                isSunset
                  ? "mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-primary/15"
                  : "mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-orange-100"
              }
            >
              <Wrench className={isSunset ? "h-8 w-8 text-primary" : "h-8 w-8 text-orange-600"} />
            </div>
            <CardTitle className="text-2xl font-bold text-foreground">Under Maintenance</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-center">
            <div className={`flex items-center justify-center gap-2 ${isSunset ? "text-primary" : "text-orange-600"}`}>
              <Clock className="h-4 w-4" />
              <span className="text-sm font-medium">Scheduled Maintenance</span>
            </div>

            <div className="space-y-3 text-muted-foreground">
              <p>We&apos;re currently performing scheduled maintenance to improve your experience.</p>
              <p className="text-sm">We&apos;ll be back shortly. Thank you for your patience!</p>
            </div>

            <div
              className={
                isSunset
                  ? "rounded-lg border border-primary/35 bg-primary/10 p-3"
                  : "rounded-lg border border-orange-200 bg-orange-50 p-3"
              }
            >
              <div className="flex items-start gap-2">
                <AlertTriangle
                  className={`mt-0.5 h-4 w-4 flex-shrink-0 ${isSunset ? "text-primary" : "text-orange-600"}`}
                />
                <div className="text-left">
                  <p className={`text-sm font-medium ${isSunset ? "text-foreground" : "text-orange-800"}`}>
                    What&apos;s happening?
                  </p>
                  <p className={`mt-1 text-xs ${isSunset ? "text-muted-foreground" : "text-orange-700"}`}>
                    We&apos;re updating our systems to bring you better features and improved performance.
                  </p>
                </div>
              </div>
            </div>

            <div className="border-t border-border pt-4">
              <p className="text-xs text-muted-foreground">
                Expected completion: <span className="font-medium">Within 30 minutes</span>
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
