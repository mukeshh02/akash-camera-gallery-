import fs from "fs"
import path from "path"
import { slugifyTitle } from "./brand"

const DATA_DIR = path.join(process.cwd(), "data")
const STORE_PATH = path.join(DATA_DIR, "galleries.json")

function ensureStore() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true })
  }
  if (!fs.existsSync(STORE_PATH)) {
    const initial = [
      {
        slug: "rahul-and-priya",
        folderId: "demo",
        title: "Rahul & Priya",
        pin: "",
        views: 12,
        downloads: 4,
        favoritesSubmissions: [],
        createdAt: new Date().toISOString(),
      },
    ]
    fs.writeFileSync(STORE_PATH, JSON.stringify(initial, null, 2), "utf8")
  }
}

export function listGalleries() {
  ensureStore()
  try {
    const raw = fs.readFileSync(STORE_PATH, "utf8")
    return JSON.parse(raw)
  } catch {
    return []
  }
}

function writeGalleries(galleries) {
  ensureStore()
  fs.writeFileSync(STORE_PATH, JSON.stringify(galleries, null, 2), "utf8")
}

export function getGalleryBySlug(slugOrId) {
  const galleries = listGalleries()
  return (
    galleries.find((g) => g.slug === slugOrId) ||
    galleries.find((g) => g.folderId === slugOrId) ||
    null
  )
}

export function upsertGallery({ slug, folderId, title, pin = "", layout = "masonry" }) {
  const galleries = listGalleries()
  const cleanSlug = slugifyTitle(slug || title || folderId) || folderId
  const existingIdx = galleries.findIndex((g) => g.slug === cleanSlug)

  const record = {
    slug: cleanSlug,
    folderId: folderId || "demo",
    title: title || "Client Gallery",
    pin: String(pin || "").trim(),
    layout: layout || (existingIdx >= 0 ? galleries[existingIdx].layout : "masonry") || "masonry",
    views: existingIdx >= 0 ? galleries[existingIdx].views || 0 : 0,
    downloads: existingIdx >= 0 ? galleries[existingIdx].downloads || 0 : 0,
    favoritesSubmissions:
      existingIdx >= 0 ? galleries[existingIdx].favoritesSubmissions || [] : [],
    createdAt:
      existingIdx >= 0
        ? galleries[existingIdx].createdAt
        : new Date().toISOString(),
  }

  if (existingIdx >= 0) {
    galleries[existingIdx] = record
  } else {
    galleries.unshift(record)
  }
  writeGalleries(galleries)
  return record
}

export function updateGalleryLayout(slug, layout) {
  const galleries = listGalleries()
  const idx = galleries.findIndex((g) => g.slug === slug)
  if (idx < 0) return null
  galleries[idx].layout = layout
  writeGalleries(galleries)
  return galleries[idx]
}

export function deleteGallery(slug) {
  const galleries = listGalleries().filter((g) => g.slug !== slug)
  writeGalleries(galleries)
  return galleries
}

export function incrementMetric(slugOrId, metric) {
  if (metric !== "views" && metric !== "downloads") return null
  const galleries = listGalleries()
  const idx = galleries.findIndex(
    (g) => g.slug === slugOrId || g.folderId === slugOrId
  )
  if (idx < 0) return null
  galleries[idx][metric] = (galleries[idx][metric] || 0) + 1
  writeGalleries(galleries)
  return galleries[idx]
}

export function saveFavoriteSubmission(slugOrId, { clientName, photoNames }) {
  const galleries = listGalleries()
  const idx = galleries.findIndex(
    (g) => g.slug === slugOrId || g.folderId === slugOrId
  )
  if (idx < 0) return null
  const list = galleries[idx].favoritesSubmissions || []
  list.unshift({
    clientName: clientName || "Client",
    photoNames: photoNames || [],
    submittedAt: new Date().toISOString(),
  })
  galleries[idx].favoritesSubmissions = list
  writeGalleries(galleries)
  return galleries[idx]
}
