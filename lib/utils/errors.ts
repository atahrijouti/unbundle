import { describe } from "./messages"

export const errorDetails = (err: unknown) => {
  if (err instanceof Error) {
    return err.stack ?? String(err)
  }
  return String(err)
}

export const failureMessage = (action: string, subject: string, err: unknown) =>
  `${action} failed: ${subject}\n${errorDetails(err)}`

export const typeMessage = (what: string, value: unknown, expected: string, path?: string) => {
  const message = `${what} is ${describe(value)}, not ${expected}`
  if (!path) return message
  return `${message}: ${path}`
}

export const valueMessage = (what: string, value: string, expected: string, path?: string) => {
  const message = `${what} is "${value}", not ${expected}`
  if (!path) return message
  return `${message}: ${path}`
}
