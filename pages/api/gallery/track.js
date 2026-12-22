import {
  incrementMetric,
  saveFavoriteSubmission,
} from "../../../lib/galleryStore"

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", ["POST"])
    return res.status(405).end()
  }

  const { slug, metric, clientName, photoNames } = req.body || {}
  if (!slug) {
    return res.status(400).json({ error: "slug is required" })
  }

  if (metric === "favorites") {
    const updated = await saveFavoriteSubmission(slug, {
      clientName,
      photoNames,
    })
    return res.status(200).json({ ok: true, gallery: updated })
  }

  if (metric === "views" || metric === "downloads") {
    const updated = await incrementMetric(slug, metric)
    return res.status(200).json({ ok: true, gallery: updated })
  }

  return res.status(400).json({ error: "Invalid metric" })
}
