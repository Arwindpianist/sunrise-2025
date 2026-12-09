import Link from "next/link"
import { ArrowRight, CheckCircle, Flower2, HeartHandshake, Users } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"

const STORIES = [
  {
    title: "One Notice, Three Generations Reached",
    subtitle: "A family coordinating a memorial service across email, Telegram, and printed follow-ups",
    description:
      "Relatives ranged from grandchildren on Telegram to elderly family friends who only read email. One memorial notice, written once, reached each group in the channel they actually use.",
    category: "Memorial Service",
    icon: Flower2,
    results: [
      "Every invited guest received the same accurate service details",
      "Livestream link shared again on the morning of the service",
      "No family member had to repeat arrangements by phone for days",
    ],
  },
  {
    title: "A Private Gathering Kept Private",
    subtitle: "Invited-only family gathering after a small funeral",
    description:
      "The family wanted a quiet gathering for close family only. The private gathering preset kept wording invited-only, and the audience list was limited to direct family contacts.",
    category: "Private Gathering",
    icon: Users,
    results: [
      "Details shared only with invited guests",
      "Clear, gentle wording avoided wider forwarding",
      "One update covered a venue change for everyone at once",
    ],
  },
  {
    title: "Acknowledgements Without a Second Project",
    subtitle: "Thanking a community after weeks of support",
    description:
      "After the service, the family sent one acknowledgement to everyone who had sent messages, flowers, and food, using the same contact list built for the service notice.",
    category: "Acknowledgement",
    icon: HeartHandshake,
    results: [
      "Thank-you note sent to the full support community in minutes",
      "Personal replies could then be written at the family's own pace",
      "Contact list remains ready for anniversary remembrance",
    ],
  },
]

export default function SunsetCaseStudies() {
  return (
    <div className="min-h-screen bg-background">
      <section className="container mx-auto px-4 py-12 text-center sm:py-20">
        <div className="mx-auto max-w-4xl">
          <div className="mb-6 flex justify-center">
            <div className="rounded-full bg-primary/15 p-3">
              <Flower2 className="h-8 w-8 text-primary" />
            </div>
          </div>
          <h1 className="mb-4 text-3xl font-bold leading-tight text-foreground sm:mb-6 sm:text-5xl">
            How Families Use Sunset
          </h1>
          <p className="px-2 text-lg leading-relaxed text-muted-foreground sm:text-xl">
            Illustrative stories based on the memorial workflows Sunset is built for: one clear notice, private
            gatherings, and unhurried acknowledgements.
          </p>
        </div>
      </section>

      <section className="container mx-auto px-4 pb-12">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {STORIES.map(({ icon: Icon, ...story }) => (
            <Card key={story.title} className="sunset-panel border-border bg-card shadow-sm">
              <CardHeader>
                <Badge className="w-fit border-primary/35 bg-primary/10 text-primary">{story.category}</Badge>
                <CardTitle className="flex items-start gap-3 pt-3 text-xl font-bold leading-tight text-foreground">
                  <Icon className="mt-1 h-5 w-5 shrink-0 text-primary" />
                  {story.title}
                </CardTitle>
                <p className="text-sm text-muted-foreground">{story.subtitle}</p>
              </CardHeader>
              <CardContent>
                <p className="mb-4 text-sm leading-relaxed text-muted-foreground">{story.description}</p>
                <ul className="space-y-2">
                  {story.results.map((result) => (
                    <li key={result} className="flex items-start gap-2 text-sm text-muted-foreground">
                      <CheckCircle className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                      {result}
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      <section className="container mx-auto px-4 py-12 text-center">
        <div className="mx-auto max-w-3xl">
          <h2 className="mb-4 text-2xl font-bold text-foreground sm:text-3xl">Handled With Care, From First Notice to Final Thanks</h2>
          <p className="mb-6 text-lg text-muted-foreground sm:mb-8">
            Start free, use the memorial presets, and keep every family contact in one calm place.
          </p>
          <div className="flex flex-col justify-center gap-4 sm:flex-row">
            <Button asChild size="lg">
              <Link href="/register">
                Start Free
                <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link href="/memorial">See Memorial Templates</Link>
            </Button>
          </div>
        </div>
      </section>
    </div>
  )
}
