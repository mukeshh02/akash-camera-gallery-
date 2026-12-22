import fs from "fs"
import os from "os"
import path from "path"
import bundledGalleries from "../data/galleries.json"
import { slugifyTitle } from "./brand"

const BUNDLED_PATH = path.join(process.cwd(), "data", "galleries.json")
const TMP_PATH = path.join(os.tmpdir(), "akash-camera-galleries.json")

let memoryStore = null

function readJsonSafe(filePath) {
  try {
    if (fs.existsSync(filePath)) {
      const raw = fs.readFileSync(filePath, "utf8")
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed)) return parsed
    }
  } catch {}
  return null
}

function getBaseGalleries() {
  const diskData = readJsonSafe(BUNDLED_PATH)
  if (diskData && diskData.length > 0) return diskData
  if (Array.isArray(bundledGalleries)) return bundledGalleries
  return []
}

function mergeGalleries(baseList, overrideList) {
  const map = new Map()
  for (const item of baseList || []) {
    if (item && item.slug) map.set(item.slug, item)
  }
  for (const item of overrideList || []) {
    if (item && item.slug) map.set(item.slug, item)
  }
  return Array.from(map.values())
}

export function listGalleries() {
  const baseList = getBaseGalleries()
  const tmpData = readJsonSafe(TMP_PATH)

  if (tmpData && tmpData.length > 0) {
    memoryStore = mergeGalleries(baseList, tmpData)
    return memoryStore
  }

  if (Array.isArray(memoryStore) && memoryStore.length > 0) {
    return mergeGalleries(baseList, memoryStore)
  }

  memoryStore = [...baseList]
  return memoryStore
}

function writeGalleries(galleries) {
  memoryStore = galleries

  // Try bundled path first (works in local dev)
  try {
    const dir = path.dirname(BUNDLED_PATH)
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true })
    }
    fs.writeFileSync(BUNDLED_PATH, JSON.stringify(galleries, null, 2), "utf8")
    return
  } catch {}

  // On Vercel serverless (read-only filesystem), persist to /tmp
  try {
    fs.writeFileSync(TMP_PATH, JSON.stringify(galleries, null, 2), "utf8")
  } catch {}
}

export function getGalleryBySlug(slugOrId) {
  const galleries = listGalleries()
  return (
    galleries.find((g) => g.slug === slugOrId) ||
    galleries.find((g) => g.folderId === slugOrId) ||
    null
  )
}

export function upsertGallery({
  slug,
  folderId,
  title,
  pin = "",
  layout = "masonry",
}) {
  const galleries = [...listGalleries()]
  const cleanSlug = slugifyTitle(slug || title || folderId) || folderId
  const existingIdx = galleries.findIndex((g) => g.slug === cleanSlug)

  const record = {
    slug: cleanSlug,
    folderId: folderId || "demo",
    title: title || "Client Gallery",
    pin: String(pin || "").trim(),
    layout:
      layout ||
      (existingIdx >= 0 ? galleries[existingIdx].layout : "masonry") ||
      "masonry",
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
  const galleries = [...listGalleries()]
  const idx = galleries.findIndex((g) => g.slug === slug)
  if (idx < 0) return null
  galleries[idx] = { ...galleries[idx], layout }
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
  const galleries = [...listGalleries()]
  const idx = galleries.findIndex(
    (g) => g.slug === slugOrId || g.folderId === slugOrId
  )
  if (idx < 0) return null
  galleries[idx] = {
    ...galleries[idx],
    [metric]: (galleries[idx][metric] || 0) + 1,
  }
  writeGalleries(galleries)
  return galleries[idx]
}

export function saveFavoriteSubmission(slugOrId, { clientName, photoNames }) {
  const galleries = [...listGalleries()]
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
  galleries[idx] = { ...galleries[idx], favoritesSubmissions: list }
  writeGalleries(galleries)
  return galleries[idx]
}
