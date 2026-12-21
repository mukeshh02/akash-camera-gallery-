export const BASE_PATH = "/client-gallery"

export const BRAND = {
  companyName: process.env.NEXT_PUBLIC_COMPANY_NAME || "Akash Camera",
  tagline:
    process.env.NEXT_PUBLIC_COMPANY_TAGLINE || "Wedding & Portrait Photography",
  website: process.env.NEXT_PUBLIC_COMPANY_WEBSITE || "https://akashcamera.com/",
}

/**
 * Extracts a Google Drive folder ID from either a raw folder ID or a full Drive folder URL.
 */
export function extractDriveFolderId(input = "") {
  const trimmed = String(input).trim()
  if (!trimmed) return ""
  const folderMatch = trimmed.match(/\/folders\/([a-zA-Z0-9_-]+)/)
  if (folderMatch) return folderMatch[1]
  const idMatch = trimmed.match(/[?&]id=([a-zA-Z0-9_-]+)/)
  if (idMatch) return idMatch[1]
  return trimmed
}

/**
 * Converts a client/event title into a clean URL slug (e.g., "Rahul & Priya" -> "rahul-priya").
 */
export function slugifyTitle(title = "") {
  return String(title)
    .toLowerCase()
    .trim()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
}
