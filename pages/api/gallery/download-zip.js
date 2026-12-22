import JSZip from "jszip"
import { incrementMetric } from "../../../lib/galleryStore"

export const config = {
  api: {
    responseLimit: false,
  },
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", ["POST"])
    return res.status(405).end()
  }

  const { files = [], title = "Gallery", slug } = req.body || {}
  if (!Array.isArray(files) || files.length === 0) {
    return res.status(400).json({ error: "No files to download" })
  }

  try {
    const zip = new JSZip()
    const folder = zip.folder(
      title.replace(/[^a-z0-9 _-]/gi, "").trim() || "Photos"
    )

    // Limit to 100 photos per zip request for memory safety
    const batch = files.slice(0, 100)
    await Promise.all(
      batch.map(async (file, idx) => {
        const url =
          file.fullUrl ||
          `https://lh3.googleusercontent.com/d/${file.id}=w1600`
        const resp = await fetch(url)
        if (!resp.ok) return
        const arrBuf = await resp.arrayBuffer()
        const safeName =
          file.name && /\.[a-z0-9]+$/i.test(file.name)
            ? file.name
            : `photo-${idx + 1}.jpg`
        folder.file(safeName, Buffer.from(arrBuf))
      })
    )

    const zipBuffer = await zip.generateAsync({ type: "nodebuffer" })
    if (slug) {
      await incrementMetric(slug, "downloads")
    }

    const safeFileName =
      (title.replace(/[^a-z0-9_-]/gi, "-") || "gallery") + "-AkashCamera.zip"
    res.setHeader("Content-Type", "application/zip")
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${safeFileName}"`
    )
    return res.status(200).send(zipBuffer)
  } catch (err) {
    console.error("ZIP download error:", err)
    return res.status(500).json({ error: "Failed to generate ZIP" })
  }
}
