import { useMemo, useState } from "react"
import Head from "next/head"
import UploadFiles from "../components/UploadFile"
import ImageView from "../components/homeImageView"
import { useSession, getSession } from "next-auth/client"
import { fetchDriveFolderPhotos } from "../lib/drive"
import { listGalleries } from "../lib/galleryStore"
import { BRAND, extractDriveFolderId, slugifyTitle } from "../lib/brand"

const LAYOUT_OPTIONS = [
  { value: "masonry", label: "Masonry" },
  { value: "grid", label: "Grid" },
  { value: "editorial", label: "Editorial" },
]

export default function Home({
  files,
  folderName,
  isDemo,
  error,
  initialGalleries = [],
}) {
  const [session] = useSession()
  const [driveInput, setDriveInput] = useState("")
  const [eventTitle, setEventTitle] = useState("")
  const [customSlug, setCustomSlug] = useState("")
  const [pin, setPin] = useState("")
  const [layout, setLayout] = useState("masonry")
  const [previewLayout, setPreviewLayout] = useState("masonry")
  const [saving, setSaving] = useState(false)
  const [copiedSlug, setCopiedSlug] = useState("")
  const [galleries, setGalleries] = useState(initialGalleries)

  const effectiveSlug =
    slugifyTitle(customSlug || eventTitle) ||
    extractDriveFolderId(driveInput)

  const stats = useMemo(() => {
    return galleries.reduce(
      (acc, g) => {
        acc.views += g.views || 0
        acc.downloads += g.downloads || 0
        acc.selections += (g.favoritesSubmissions || []).length
        return acc
      },
      { count: galleries.length, views: 0, downloads: 0, selections: 0 }
    )
  }, [galleries])

  const handleTitleChange = (val) => {
    setEventTitle(val)
    if (!customSlug || customSlug === slugifyTitle(eventTitle)) {
      setCustomSlug(slugifyTitle(val))
    }
  }

  const buildSharePath = (gOrSlug) => {
    const g =
      typeof gOrSlug === "string"
        ? galleries.find((item) => item.slug === gOrSlug) || { slug: gOrSlug }
        : gOrSlug
    const params = new URLSearchParams()
    if (g.folderId && g.folderId !== "demo") {
      params.set("fid", g.folderId)
    }
    if (g.title) {
      params.set("title", g.title)
    }
    if (g.layout && g.layout !== "masonry") {
      params.set("layout", g.layout)
    }
    const qs = params.toString()
    return `/client-gallery/gallery/${g.slug}${qs ? `?${qs}` : ""}`
  }

  const copyShareUrl = (gOrSlug) => {
    if (typeof window === "undefined") return
    const slug = typeof gOrSlug === "string" ? gOrSlug : gOrSlug.slug
    const fullUrl = `${window.location.origin}${buildSharePath(gOrSlug)}`
    navigator.clipboard.writeText(fullUrl)
    setCopiedSlug(slug)
    setTimeout(() => setCopiedSlug(""), 2500)
  }

  const handleCreateGallery = async (e) => {
    e.preventDefault()
    const folderId = extractDriveFolderId(driveInput) || "demo"
    if (!eventTitle.trim() && !driveInput.trim()) return

    setSaving(true)
    try {
      const res = await fetch("/client-gallery/api/gallery", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug: effectiveSlug,
          folderId,
          title: eventTitle.trim() || "Client Gallery",
          pin: pin.trim(),
          layout,
        }),
      })
      const data = await res.json()
      if (data.gallery) {
        setGalleries((prev) => {
          const filtered = prev.filter((g) => g.slug !== data.gallery.slug)
          return [data.gallery, ...filtered]
        })
        copyShareUrl(data.gallery)
        setDriveInput("")
        setEventTitle("")
        setCustomSlug("")
        setPin("")
      }
    } finally {
      setSaving(false)
    }
  }

  const handleDeleteGallery = async (slug) => {
    const res = await fetch(`/client-gallery/api/gallery?slug=${encodeURIComponent(slug)}`, {
      method: "DELETE",
    })
    const data = await res.json()
    if (data.galleries) setGalleries(data.galleries)
  }

  const handleChangeGalleryLayout = async (slug, nextLayout) => {
    const res = await fetch("/client-gallery/api/gallery", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ slug, layout: nextLayout }),
    })
    const data = await res.json()
    if (data.gallery) {
      setGalleries((prev) =>
        prev.map((g) => (g.slug === slug ? data.gallery : g))
      )
    }
  }

  return (
    <div className="studio-page-bg">
      <Head>
        <title>{`${folderName} | ${BRAND.companyName}`}</title>
        <meta
          property="og:title"
          content={`${folderName} — ${BRAND.companyName}`}
        />
        <meta property="og:description" content={BRAND.tagline} />
      </Head>

      <main className="studio-shell studio-main">
        {/* Top Studio Heading + KPI Row */}
        <section className="studio-top-section">
          <div>
            <div className="share-builder-eyebrow">Client Delivery Studio</div>
            <h1 className="studio-page-title">Gallery Manager</h1>
            <p className="studio-page-sub">
              Create private Google Drive wedding galleries, customize layouts,
              and track client selections.
            </p>
          </div>

          <div className="studio-kpi-grid">
            <div className="studio-kpi-card">
              <span className="studio-kpi-value">{stats.count}</span>
              <span className="studio-kpi-label">Galleries</span>
            </div>
            <div className="studio-kpi-card">
              <span className="studio-kpi-value">{stats.views}</span>
              <span className="studio-kpi-label">Total Views</span>
            </div>
            <div className="studio-kpi-card">
              <span className="studio-kpi-value">{stats.downloads}</span>
              <span className="studio-kpi-label">Downloads</span>
            </div>
            <div className="studio-kpi-card">
              <span className="studio-kpi-value">{stats.selections}</span>
              <span className="studio-kpi-label">Selections</span>
            </div>
          </div>
        </section>

        {/* Create Client Share Link Card (Clean 2-Row Form) */}
        <section className="share-builder-card">
          <div className="share-builder-header">
            <h2 className="share-builder-heading">Create Client Share Link</h2>
            <span className="share-builder-hint">
              Paste a shared Google Drive folder URL to generate a branded link
            </span>
          </div>

          <form onSubmit={handleCreateGallery} className="studio-form">
            <div className="studio-form-row-top">
              <div className="studio-field">
                <label className="studio-label">
                  Google Drive Folder URL or ID
                </label>
                <input
                  className="studio-input-v2"
                  type="text"
                  placeholder="https://drive.google.com/drive/folders/..."
                  value={driveInput}
                  onChange={(e) => setDriveInput(e.target.value)}
                />
              </div>

              <div className="studio-field">
                <label className="studio-label">Event Title</label>
                <input
                  className="studio-input-v2"
                  type="text"
                  placeholder="e.g. Rahul & Priya Wedding"
                  value={eventTitle}
                  onChange={(e) => handleTitleChange(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="studio-form-row-bottom">
              <div className="studio-field">
                <label className="studio-label">Short URL Slug</label>
                <div className="studio-slug-wrap">
                  <span className="studio-slug-prefix">/client-gallery/gallery/</span>
                  <input
                    className="studio-slug-input"
                    type="text"
                    placeholder="rahul-priya"
                    value={customSlug}
                    onChange={(e) =>
                      setCustomSlug(slugifyTitle(e.target.value))
                    }
                  />
                </div>
              </div>

              <div className="studio-field">
                <label className="studio-label">PIN (Optional)</label>
                <input
                  className="studio-input-v2"
                  type="text"
                  maxLength={6}
                  placeholder="4-digit"
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                />
              </div>

              <div className="studio-field">
                <label className="studio-label">Default Layout</label>
                <div className="segmented-control" role="group">
                  {LAYOUT_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      className={`segmented-btn ${
                        layout === opt.value ? "active" : ""
                      }`}
                      onClick={() => setLayout(opt.value)}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="studio-field studio-field-submit">
                <button
                  className="studio-submit-btn"
                  type="submit"
                  disabled={saving || !eventTitle.trim()}
                >
                  {saving ? "Saving..." : "Save & Copy Link"}
                </button>
              </div>
            </div>
          </form>

          {error && !isDemo && (
            <div className="text-danger small mt-3">{error}</div>
          )}
        </section>

        {/* Saved Client Galleries List */}
        {galleries.length > 0 && (
          <section className="gallery-list-card">
            <div className="gallery-list-label">
              Active Client Galleries ({galleries.length})
            </div>

            <div className="gallery-rows">
              {galleries.map((g) => (
                <div key={g.slug} className="gallery-row-card">
                  <div className="gallery-row-info">
                    <div className="gallery-row-title-line">
                      <span className="gallery-row-title">{g.title}</span>
                      <a
                        href={buildSharePath(g)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="gallery-row-slug"
                      >
                        /gallery/{g.slug} ↗
                      </a>
                      {g.pin && (
                        <span className="gallery-pin-badge">PIN {g.pin}</span>
                      )}
                    </div>

                    <div className="gallery-row-metrics">
                      <span>
                        <strong>{g.views || 0}</strong> views
                      </span>
                      <span className="metric-sep">·</span>
                      <span>
                        <strong>{g.downloads || 0}</strong> downloads
                      </span>
                      <span className="metric-sep">·</span>
                      <span>
                        <strong>
                          {(g.favoritesSubmissions || []).length}
                        </strong>{" "}
                        selections
                      </span>
                      {(g.favoritesSubmissions || []).length > 0 && (
                        <>
                          <span className="metric-sep">·</span>
                          <span style={{ color: "#2b2824" }}>
                            Latest:{" "}
                            <strong>
                              {g.favoritesSubmissions[0].clientName}
                            </strong>{" "}
                            ({g.favoritesSubmissions[0].photoNames.length}{" "}
                            photos)
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="gallery-row-actions">
                    <div
                      className="segmented-control segmented-sm"
                      role="group"
                      aria-label="Gallery layout"
                    >
                      {LAYOUT_OPTIONS.map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          className={`segmented-btn ${
                            (g.layout || "masonry") === opt.value
                              ? "active"
                              : ""
                          }`}
                          onClick={() =>
                            handleChangeGalleryLayout(g.slug, opt.value)
                          }
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      className="studio-action-btn"
                      onClick={() => copyShareUrl(g)}
                    >
                      {copiedSlug === g.slug ? "Copied!" : "Copy Link"}
                    </button>
                    <a
                      className="studio-action-btn dark"
                      href={buildSharePath(g)}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Open
                    </a>
                    <button
                      type="button"
                      className="studio-action-btn danger"
                      onClick={() => handleDeleteGallery(g.slug)}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Clean Preview Header */}
        <div className="studio-preview-bar">
          <div>
            <span className="studio-preview-eyebrow">Live Preview</span>
            <span className="studio-preview-meta">
              {folderName} · {files.length} Photos
            </span>
          </div>
          <div className="segmented-control segmented-sm" role="group">
            {LAYOUT_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                className={`segmented-btn ${
                  previewLayout === opt.value ? "active" : ""
                }`}
                onClick={() => setPreviewLayout(opt.value)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </main>

      <ImageView
        files={files}
        externalLayoutMode={previewLayout}
        hideLayoutSwitcher={true}
      />

      <footer className="gallery-luxury-footer">
        <img
          src="/client-gallery/acp-logo-header.png"
          alt={BRAND.companyName}
          className="footer-logo"
        />
        <div className="footer-brand">{BRAND.companyName}</div>
        <div className="footer-tagline">{BRAND.tagline}</div>
        <div className="footer-links">
          {BRAND.website && (
            <a href={BRAND.website} target="_blank" rel="noopener noreferrer">
              {BRAND.website.replace(/^https?:\/\//, "")}
            </a>
          )}
          <button
            type="button"
            className="footer-top-btn"
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          >
            Back to top ↑
          </button>
        </div>
      </footer>

      {session && (
        <div
          style={{
            position: "fixed",
            bottom: "25px",
            right: "25px",
          }}
        >
          <UploadFiles />
        </div>
      )}
    </div>
  )
}

export async function getServerSideProps(context) {
  let session = null
  if (process.env.NEXT_PUBLIC_ENABLE_AUTH === "true") {
    try {
      session = await getSession(context)
    } catch {
      session = null
    }
  }
  const { files, folderName, isDemo, error } = await fetchDriveFolderPhotos()
  const initialGalleries = await listGalleries()
  return {
    props: { session, files, folderName, isDemo, error, initialGalleries },
  }
}
