declare module "web-push" {
  const webpush: any
  export default webpush
  export function setVapidDetails(subject: string, publicKey: string, privateKey: string): void
  export function sendNotification(subscription: unknown, payload?: string | Buffer | null, options?: unknown): Promise<unknown>
}
