import {
  deleteGallery,
  isRedisConfigured,
  listGalleries,
  updateGalleryLayout,
  upsertGallery,
} from "../../../lib/galleryStore"

export default async function handler(req, res) {
  if (req.method === "GET") {
    const galleries = await listGalleries()
    return res.status(200).json({
      galleries,
      storage: isRedisConfigured() ? "redis" : "fallback",
    })
  }

  if (req.method === "POST") {
    const { slug, folderId, title, pin, layout } = req.body || {}
    if (!folderId && !title) {
      return res
        .status(400)
        .json({ error: "Folder ID or Event Title is required" })
    }
    const gallery = await upsertGallery({ slug, folderId, title, pin, layout })
    return res.status(200).json({ gallery })
  }

  if (req.method === "PATCH") {
    const { slug, layout } = req.body || {}
    if (!slug || !layout) {
      return res.status(400).json({ error: "slug and layout are required" })
    }
    const gallery = await updateGalleryLayout(slug, layout)
    if (!gallery) {
      return res.status(404).json({ error: "Gallery not found" })
    }
    return res.status(200).json({ gallery })
  }

  if (req.method === "DELETE") {
    const slug = (req.query && req.query.slug) || (req.body && req.body.slug)
    if (!slug) {
      return res.status(400).json({ error: "Slug is required" })
    }
    const galleries = await deleteGallery(slug)
    return res.status(200).json({ galleries })
  }

  res.setHeader("Allow", ["GET", "POST", "PATCH", "DELETE"])
  return res.status(405).end(`Method ${req.method} Not Allowed`)
}
