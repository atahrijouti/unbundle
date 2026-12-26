export const requireInstalled = (packageName: string, helperName: string) => {
  try {
    import.meta.resolve(packageName)
  } catch {
    throw new Error(`Missing package: ${packageName}\nInstall it to format with ${helperName}()`)
  }
}
