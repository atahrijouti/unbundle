export const errorDetails = (err: unknown) => {
  if (err instanceof Error) {
    return err.stack ?? String(err)
  }
  return String(err)
}

export const failureMessage = (action: string, subject: string, err: unknown) =>
  `${action} failed: ${subject}\n${errorDetails(err)}`
