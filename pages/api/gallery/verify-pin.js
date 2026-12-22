import { getGalleryBySlug } from "../../../lib/galleryStore"

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", ["POST"])
    return res.status(405).end()
  }

  const { slug, pin } = req.body || {}
  const gallery = await getGalleryBySlug(slug)

  if (!gallery || !gallery.pin) {
    return res.status(200).json({ ok: true })
  }

  if (String(pin || "").trim() === String(gallery.pin).trim()) {
    return res.status(200).json({ ok: true })
  }

  return res.status(401).json({ ok: false, error: "Incorrect PIN" })
}
