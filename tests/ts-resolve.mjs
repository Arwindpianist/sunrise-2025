// Lets Node 22.18+/24 run the app's TypeScript modules, which import without extensions.
import { registerHooks } from "node:module"

registerHooks({
  resolve(specifier, context, next) {
    if (context.parentURL?.endsWith(".ts")) {
      if (specifier.startsWith("./") && !/\.\w+$/.test(specifier)) return next(`${specifier}.ts`, context)
      if (specifier.startsWith("@/")) {
        return next(new URL(`../apps/sunrise-web/${specifier.slice(2)}.ts`, import.meta.url).href, context)
      }
    }
    return next(specifier, context)
  },
})
