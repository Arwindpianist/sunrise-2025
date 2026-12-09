import Link from "next/link"
import { ArrowRight, BookOpen, Flower2, HeartHandshake, Mail, Users } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"

const ARTICLES = [
  {
    title: "Announcing a Memorial Service With Care",
    excerpt:
      "What to include in a service announcement, how much detail is enough, and how to share livestream and reception information without overwhelming grieving readers.",
    category: "Service Notices",
    readTime: "6 min read",
    href: "/memorial",
    icon: Flower2,
  },
  {
    title: "Writing a Condolence Note That Helps",
    excerpt:
      "Short, sincere wording for condolence messages to family, friends, and wider communities, including what to avoid and how to offer practical support.",
    category: "Condolences",
    readTime: "5 min read",
    href: "/memorial#templates",
    icon: HeartHandshake,
  },
  {
    title: "Keeping Family Contacts in One Place",
    excerpt:
      "How families organise relatives, family friends, faith communities, and colleagues so memorial updates reach everyone without duplicate or missed messages.",
    category: "Contact Care",
    readTime: "5 min read",
    href: "/features",
    icon: Users,
  },
  {
    title: "Reaching Everyone Across Channels",
    excerpt:
      "Email, Telegram, Discord, and Slack each reach different generations. How to keep one consistent, dignified message across all of them.",
    category: "Communication",
    readTime: "7 min read",
    href: "/playground",
    icon: Mail,
  },
]

export default function SunsetBlog() {
  return (
    <div className="min-h-screen bg-background">
      <section className="container mx-auto px-4 py-12 text-center sm:py-20">
        <div className="mx-auto max-w-4xl">
          <div className="mb-6 flex justify-center">
            <div className="rounded-full bg-primary/15 p-3">
              <BookOpen className="h-8 w-8 text-primary" />
            </div>
          </div>
          <h1 className="mb-4 text-3xl font-bold leading-tight text-foreground sm:mb-6 sm:text-5xl md:text-6xl">
            Remembrance &amp; Memorial Blog
          </h1>
          <p className="mb-6 px-2 text-lg leading-relaxed text-muted-foreground sm:mb-8 sm:text-xl md:text-2xl">
            Gentle guidance on memorial notices, condolence writing, and family communication during difficult
            times.
          </p>
          <div className="mb-8 flex flex-wrap justify-center gap-2">
            {ARTICLES.map((article) => (
              <Badge key={article.category} variant="outline" className="border-border bg-card/60">
                {article.category}
              </Badge>
            ))}
          </div>
        </div>
      </section>

      <section className="container mx-auto px-4 py-12">
        <h2 className="mb-8 text-center text-2xl font-bold text-foreground sm:mb-12 sm:text-3xl">
          Featured Articles
        </h2>
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {ARTICLES.map(({ icon: Icon, ...article }) => (
            <Card key={article.title} className="sunset-panel border-border bg-card shadow-sm">
              <CardHeader className="pb-4">
                <div className="mb-2 flex items-center justify-between">
                  <Badge className="border-primary/35 bg-primary/10 text-primary">{article.category}</Badge>
                  <span className="text-sm text-muted-foreground">{article.readTime}</span>
                </div>
                <CardTitle className="flex items-start gap-3 text-xl font-bold leading-tight text-foreground sm:text-2xl">
                  <Icon className="mt-1 h-5 w-5 shrink-0 text-primary" />
                  {article.title}
                </CardTitle>
                <p className="text-sm text-muted-foreground">By Sunset Team</p>
              </CardHeader>
              <CardContent>
                <p className="mb-4 leading-relaxed text-muted-foreground">{article.excerpt}</p>
                <Button asChild className="w-full sm:w-auto">
                  <Link href={article.href}>
                    Read More
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </Link>
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      <section className="bg-primary py-12 text-primary-foreground sm:py-16">
        <div className="container mx-auto px-4 text-center">
          <h2 className="mb-4 text-2xl font-bold sm:mb-6 sm:text-3xl">Stay Updated With Remembrance Guidance</h2>
          <p className="mx-auto mb-6 max-w-2xl text-lg opacity-90 sm:mb-8 sm:text-xl">
            Occasional, thoughtful guidance on memorial communication. No noise, and you can unsubscribe at any
            time.
          </p>
          <div className="mx-auto flex max-w-md flex-col justify-center gap-4 sm:flex-row">
            <input
              type="email"
              placeholder="Enter your email address"
              className="flex-1 rounded-lg px-4 py-3 text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
            />
            <Button size="lg" variant="secondary">
              Subscribe
            </Button>
          </div>
        </div>
      </section>

      <section className="container mx-auto px-4 py-12 text-center">
        <div className="mx-auto max-w-3xl">
          <h2 className="mb-4 text-2xl font-bold text-foreground sm:mb-6 sm:text-3xl">
            When You Are Ready, the Words Are Ready Too
          </h2>
          <p className="mb-6 text-lg text-muted-foreground sm:mb-8 sm:text-xl">
            Start a memorial notice from a dignified preset and reach everyone who should hear it from the family
            first.
          </p>
          <div className="flex flex-col justify-center gap-4 sm:flex-row">
            <Button asChild size="lg">
              <Link href="/dashboard/events/create">Create a Memorial Notice</Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link href="/features">Explore Features</Link>
            </Button>
          </div>
        </div>
      </section>
    </div>
  )
}
