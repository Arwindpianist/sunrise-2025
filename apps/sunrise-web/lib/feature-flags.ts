const isEnabled = (value: string | undefined, defaultValue: boolean) => {
  if (value === undefined) return defaultValue
  return value === "true"
}

export const featureFlags = {
  // Default on so web push / SW work in production without a missing env flag.
  enablePwaGlobal: isEnabled(process.env.NEXT_PUBLIC_ENABLE_PWA_GLOBAL, true),
  enableGlobalFloatingSos: isEnabled(
    process.env.NEXT_PUBLIC_ENABLE_GLOBAL_FLOATING_SOS,
    false,
  ),
  enableGlobalHelp: isEnabled(process.env.NEXT_PUBLIC_ENABLE_GLOBAL_HELP, true),
  enableGa: isEnabled(process.env.NEXT_PUBLIC_ENABLE_GA, false),
  enableSos: isEnabled(process.env.NEXT_PUBLIC_ENABLE_SOS, false),
  // Off by default so production no longer shows permanent "upgrading" chrome.
  showUpgradeNotice: isEnabled(process.env.NEXT_PUBLIC_SHOW_UPGRADE_NOTICE, false),
}

