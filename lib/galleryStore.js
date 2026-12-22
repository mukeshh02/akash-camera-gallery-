import fs from "fs"
import os from "os"
import path from "path"
import bundledGalleries from "../data/galleries.json"
import { slugifyTitle } from "./brand"

const BUNDLED_PATH = path.join(process.cwd(), "data", "galleries.json")
const TMP_PATH = path.join(os.tmpdir(), "akash-camera-galleries.json")
const REDIS_KEY = "akash_camera_galleries_v1"

let memoryStore = null

function getRedisConfig() {
  const url = (
    process.env.KV_REST_API_URL ||
    process.env.UPSTASH_REDIS_REST_URL ||
    ""
  )
    .trim()
    .replace(/\/+$/, "")
  const token = (
    process.env.KV_REST_API_TOKEN ||
    process.env.UPSTASH_REDIS_REST_TOKEN ||
    ""
  ).trim()
  if (!url || !token) return null
  return { url, token }
}

async function redisCommand(commandArgs) {
  const cfg = getRedisConfig()
  if (!cfg) return null
  try {
    const res = await fetch(cfg.url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${cfg.token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(commandArgs),
    })
    if (!res.ok) return null
    const data = await res.json()
    return data.result !== undefined ? data.result : null
  } catch {
    return null
  }
}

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

export function isRedisConfigured() {
  return Boolean(getRedisConfig())
}

export async function listGalleries() {
  const baseList = getBaseGalleries()

  // 1. Prefer Upstash Redis (persistent across all Vercel instances & redeploys)
  if (isRedisConfigured()) {
    const raw = await redisCommand(["GET", REDIS_KEY])
    if (typeof raw === "string" && raw) {
      try {
        const parsed = JSON.parse(raw)
        if (Array.isArray(parsed)) {
          memoryStore = parsed
          return parsed
        }
      } catch {}
    }
    // Seed Redis once with bundled galleries so existing links work immediately
    const seeded = [...baseList]
    await redisCommand(["SET", REDIS_KEY, JSON.stringify(seeded)])
    memoryStore = seeded
    return seeded
  }

  // 2. Fallback for local dev or before Redis is connected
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

async function writeGalleries(galleries) {
  memoryStore = galleries

  // 1. Persist to Upstash Redis when configured
  if (isRedisConfigured()) {
    await redisCommand(["SET", REDIS_KEY, JSON.stringify(galleries)])
    return
  }

  // 2. Try bundled path first (works in local dev)
  try {
    const dir = path.dirname(BUNDLED_PATH)
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true })
    }
    fs.writeFileSync(BUNDLED_PATH, JSON.stringify(galleries, null, 2), "utf8")
    return
  } catch {}

  // 3. Last resort fallback on serverless without Redis
  try {
    fs.writeFileSync(TMP_PATH, JSON.stringify(galleries, null, 2), "utf8")
  } catch {}
}

export async function getGalleryBySlug(slugOrId) {
  const galleries = await listGalleries()
  return (
    galleries.find((g) => g.slug === slugOrId) ||
    galleries.find((g) => g.folderId === slugOrId) ||
    null
  )
}

export async function upsertGallery({
  slug,
  folderId,
  title,
  pin = "",
  layout = "masonry",
}) {
  const galleries = [...(await listGalleries())]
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
  await writeGalleries(galleries)
  return record
}

export async function updateGalleryLayout(slug, layout) {
  const galleries = [...(await listGalleries())]
  const idx = galleries.findIndex((g) => g.slug === slug)
  if (idx < 0) return null
  galleries[idx] = { ...galleries[idx], layout }
  await writeGalleries(galleries)
  return galleries[idx]
}

export async function deleteGallery(slug) {
  const galleries = (await listGalleries()).filter((g) => g.slug !== slug)
  await writeGalleries(galleries)
  return galleries
}

export async function incrementMetric(slugOrId, metric) {
  if (metric !== "views" && metric !== "downloads") return null
  const galleries = [...(await listGalleries())]
  const idx = galleries.findIndex(
    (g) => g.slug === slugOrId || g.folderId === slugOrId
  )
  if (idx < 0) return null
  galleries[idx] = {
    ...galleries[idx],
    [metric]: (galleries[idx][metric] || 0) + 1,
  }
  await writeGalleries(galleries)
  return galleries[idx]
}

export async function saveFavoriteSubmission(
  slugOrId,
  { clientName, photoNames }
) {
  const galleries = [...(await listGalleries())]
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
  await writeGalleries(galleries)
  return galleries[idx]
}
