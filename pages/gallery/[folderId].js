import { useEffect, useMemo, useState } from "react"
import Head from "next/head"
import { Button, Form, Modal } from "react-bootstrap"
import ImageView from "../../components/homeImageView"
import { getFullUrl } from "../../components/ImageComponent"
import { fetchDriveFolderPhotos } from "../../lib/drive"
import { getGalleryBySlug } from "../../lib/galleryStore"
import { BRAND } from "../../lib/brand"

export default function ClientGalleryPage({
  files,
  albums = [],
  title,
  slug,
  defaultLayout = "masonry",
  requiresPin,
  isDemo,
  error,
}) {
  const [unlocked, setUnlocked] = useState(!requiresPin)
  const [pinInput, setPinInput] = useState("")
  const [pinError, setPinError] = useState("")
  const [pinLoading, setPinLoading] = useState(false)

  const [activeTab, setActiveTab] = useState("ALL")
  const [layoutMode, setLayoutMode] = useState(defaultLayout || "masonry")
  const [favorites, setFavorites] = useState([])
  const [zipLoading, setZipLoading] = useState(false)

  const [showSendModal, setShowSendModal] = useState(false)
  const [clientName, setClientName] = useState("")
  const [selectionSent, setSelectionSent] = useState(false)

  const storageFavKey = `akash_favs_${slug}`
  const storagePinKey = `akash_pin_${slug}`

  useEffect(() => {
    if (typeof window === "undefined") return
    try {
      const savedFavs = JSON.parse(localStorage.getItem(storageFavKey) || "[]")
      if (Array.isArray(savedFavs)) setFavorites(savedFavs)
    } catch {}
    if (requiresPin && sessionStorage.getItem(storagePinKey) === "1") {
      setUnlocked(true)
    }
  }, [slug, requiresPin, storageFavKey, storagePinKey])

  useEffect(() => {
    if (!unlocked || typeof window === "undefined") return
    const viewKey = `akash_viewed_${slug}`
    if (sessionStorage.getItem(viewKey)) return
    sessionStorage.setItem(viewKey, "1")
    fetch("/client-gallery/api/gallery/track", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ slug, metric: "views" }),
    }).catch(() => {})
  }, [unlocked, slug])

  const coverImage = files[0] ? getFullUrl(files[0]) : ""

  const visibleFiles = useMemo(() => {
    if (activeTab === "FAVORITES") {
      return files.filter((f) => favorites.includes(f.id))
    }
    if (activeTab === "ALL") return files
    return files.filter((f) => f.album === activeTab)
  }, [files, activeTab, favorites])

  const showHighlights = activeTab === "ALL" && files.length >= 4
  const highlightFiles = useMemo(
    () => (showHighlights ? files.slice(0, 3) : []),
    [showHighlights, files]
  )
  const gridFiles = useMemo(() => {
    if (!showHighlights) return visibleFiles
    const highlightIds = new Set(highlightFiles.map((f) => f.id))
    return visibleFiles.filter((f) => !highlightIds.has(f.id))
  }, [showHighlights, highlightFiles, visibleFiles])

  const toggleFavorite = (fileId) => {
    setFavorites((prev) => {
      const next = prev.includes(fileId)
        ? prev.filter((id) => id !== fileId)
        : [...prev, fileId]
      try {
        localStorage.setItem(storageFavKey, JSON.stringify(next))
      } catch {}
      return next
    })
  }

  const trackDownload = () => {
    fetch("/client-gallery/api/gallery/track", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ slug, metric: "downloads" }),
    }).catch(() => {})
  }

  const handleVerifyPin = async (e) => {
    e.preventDefault()
    setPinError("")
    setPinLoading(true)
    try {
      const res = await fetch("/client-gallery/api/gallery/verify-pin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug, pin: pinInput }),
      })
      if (res.ok) {
        sessionStorage.setItem(storagePinKey, "1")
        setUnlocked(true)
      } else {
        setPinError("Incorrect PIN. Please try again.")
      }
    } catch {
      setPinError("Could not verify PIN.")
    } finally {
      setPinLoading(false)
    }
  }

  const handleDownloadZip = async () => {
    if (visibleFiles.length === 0) return
    setZipLoading(true)
    try {
      const res = await fetch("/client-gallery/api/gallery/download-zip", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          files: visibleFiles,
          title: activeTab === "ALL" ? title : `${title}-${activeTab}`,
          slug,
        }),
      })
      if (!res.ok) throw new Error("ZIP download failed")
      const blob = await res.blob()
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = `${title.replace(/[^a-z0-9_-]/gi, "-")}-AkashCamera.zip`
      document.body.appendChild(a)
      a.click()
      a.remove()
      window.URL.revokeObjectURL(url)
    } catch {
      alert("ZIP download failed. Please try downloading individual photos.")
    } finally {
      setZipLoading(false)
    }
  }

  const handleSubmitSelection = async () => {
    const selectedPhotos = files
      .filter((f) => favorites.includes(f.id))
      .map((f) => f.name || f.id)

    await fetch("/client-gallery/api/gallery/track", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        slug,
        metric: "favorites",
        clientName: clientName.trim() || "Client",
        photoNames: selectedPhotos,
      }),
    }).catch(() => {})

    const summaryText = `*${title}* — Selected Photos (${selectedPhotos.length}) for ${BRAND.companyName}:\n${selectedPhotos
      .map((n, i) => `${i + 1}. ${n}`)
      .join("\n")}`

    try {
      await navigator.clipboard.writeText(summaryText)
    } catch {}
    setSelectionSent(true)
  }

  if (!unlocked) {
    return (
      <>
        <Head>
          <title>{`${title} | ${BRAND.companyName}`}</title>
          <meta
            property="og:title"
            content={`${title} — ${BRAND.companyName}`}
          />
          <meta
            property="og:description"
            content={`Private client gallery by ${BRAND.companyName}`}
          />
        </Head>
        <div
          className="pin-gate-backdrop"
          style={
            coverImage ? { backgroundImage: `url(${coverImage})` } : undefined
          }
        >
          <div className="cover-hero-overlay" />
          <div className="pin-gate-card">
            <div className="gallery-brand-name mb-2">{BRAND.companyName}</div>
            <h2
              style={{
                fontFamily: 'Georgia, "Times New Roman", serif',
                fontSize: "1.65rem",
                marginBottom: "0.4rem",
              }}
            >
              {title}
            </h2>
            <p className="text-muted small mb-4">
              Enter your 4-digit PIN to view this gallery
            </p>
            <Form onSubmit={handleVerifyPin}>
              <Form.Control
                type="password"
                inputMode="numeric"
                maxLength={8}
                placeholder="Enter PIN"
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                className="text-center mb-3"
                style={{ fontSize: "1.2rem", letterSpacing: "0.25em" }}
                autoFocus
              />
              {pinError && (
                <div className="text-danger small mb-2">{pinError}</div>
              )}
              <Button
                type="submit"
                variant="dark"
                block
                disabled={pinLoading || !pinInput.trim()}
              >
                {pinLoading ? "Checking..." : "Unlock Gallery"}
              </Button>
            </Form>
          </div>
        </div>
      </>
    )
  }

  return (
    <div>
      <Head>
        <title>{`${title} | ${BRAND.companyName}`}</title>
        <meta
          property="og:title"
          content={`${title} — ${BRAND.companyName}`}
        />
        <meta
          property="og:description"
          content={`View & download photos from ${BRAND.companyName}`}
        />
        {coverImage && <meta property="og:image" content={coverImage} />}
      </Head>

      <header className="cover-hero">
        {coverImage && (
          <div
            className="cover-hero-bg"
            style={{ backgroundImage: `url(${coverImage})` }}
            aria-hidden="true"
          />
        )}
        <div className="cover-hero-overlay" />
        <div className="cover-inner-frame" aria-hidden="true" />
        <div className="cover-topbar">
          <span>{BRAND.companyName}</span>
          <span>{files.length} Photographs</span>
        </div>
        <div className="cover-hero-content">
          <img
            src="/client-gallery/acp-logo-header.png"
            alt={BRAND.companyName}
            className="cover-logo"
          />
          <h1 className="cover-title">{title}</h1>
          <div className="cover-meta">
            <span>{BRAND.tagline}</span>
            <span className="cover-meta-dot" />
            <span>{files.length} Photographs</span>
          </div>
          <div className="cover-actions">
            <button
              type="button"
              className="cover-btn cover-btn-primary"
              onClick={() => {
                const el = document.getElementById("gallery-grid-start")
                if (el) el.scrollIntoView({ behavior: "smooth" })
              }}
            >
              Open Gallery
            </button>
            <button
              type="button"
              className="cover-btn cover-btn-ghost"
              disabled={zipLoading || visibleFiles.length === 0}
              onClick={handleDownloadZip}
            >
              {zipLoading ? "Preparing ZIP..." : "Download All"}
            </button>
          </div>
        </div>
        <button
          type="button"
          className="cover-scroll-cue"
          onClick={() => {
            const el = document.getElementById("gallery-intro")
            if (el) el.scrollIntoView({ behavior: "smooth" })
          }}
          aria-label="Scroll to gallery"
        >
          <span>Scroll</span>
          <span className="cover-scroll-line" />
        </button>
      </header>

      <section id="gallery-intro" className="gallery-intro-band">
        <div className="gallery-intro-eyebrow">Curated Collection</div>
        <p className="gallery-intro-quote">
          Every frame holds a moment worth keeping. Tap any photograph to view
          in full resolution, save your favorites, or download the collection.
        </p>
        <div className="gallery-intro-stats">
          <span>{files.length} High-Resolution Photos</span>
          <span className="cover-meta-dot dark" />
          <span>{favorites.length} Favorited</span>
          <span className="cover-meta-dot dark" />
          <span>Private Delivery</span>
        </div>
      </section>

      {showHighlights && (
        <section className="gallery-highlights-section" aria-label="Featured highlights">
          <div className="gallery-highlights-header">
            <span className="gallery-intro-eyebrow" style={{ marginBottom: 0 }}>
              Featured Highlights
            </span>
          </div>
          <div className="gallery-highlights-grid">
            {highlightFiles.map((file, idx) => (
              <div
                key={file.id}
                className={`highlight-card ${idx === 0 ? "highlight-lead" : ""}`}
                onClick={() => {
                  const el = document.getElementById("gallery-grid-start")
                  if (el) el.scrollIntoView({ behavior: "smooth" })
                }}
              >
                <img
                  src={getFullUrl(file)}
                  alt={file.name || "Featured photo"}
                  referrerPolicy="no-referrer"
                  loading="lazy"
                />
                <div className="highlight-card-label">
                  <span>0{idx + 1}</span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <div id="gallery-grid-start" className="album-toolbar">
        <div className="album-toolbar-inner">
          <nav className="album-tabs" aria-label="Gallery collections">
            <button
              type="button"
              className={`album-tab-btn ${activeTab === "ALL" ? "active" : ""}`}
              onClick={() => setActiveTab("ALL")}
            >
              All Photos <span className="album-tab-count">{files.length}</span>
            </button>

            {albums.map((album) => {
              const count = files.filter((f) => f.album === album).length
              return (
                <button
                  key={album}
                  type="button"
                  className={`album-tab-btn ${
                    activeTab === album ? "active" : ""
                  }`}
                  onClick={() => setActiveTab(album)}
                >
                  {album} <span className="album-tab-count">{count}</span>
                </button>
              )
            })}

            <button
              type="button"
              className={`album-tab-btn ${
                activeTab === "FAVORITES" ? "active" : ""
              }`}
              onClick={() => setActiveTab("FAVORITES")}
            >
              <svg
                width="12"
                height="12"
                viewBox="0 0 24 24"
                fill={activeTab === "FAVORITES" ? "currentColor" : "none"}
                stroke="currentColor"
                strokeWidth="2"
                style={{ marginRight: "5px", verticalAlign: "-1px" }}
              >
                <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
              </svg>
              Favorites{" "}
              <span className="album-tab-count">{favorites.length}</span>
            </button>
          </nav>

          <div className="album-actions">
            {favorites.length > 0 && (
              <button
                type="button"
                className="toolbar-btn toolbar-btn-outline"
                onClick={() => {
                  setSelectionSent(false)
                  setShowSendModal(true)
                }}
              >
                Send Selection ({favorites.length})
              </button>
            )}

            <button
              type="button"
              className="toolbar-btn toolbar-btn-solid"
              disabled={zipLoading || visibleFiles.length === 0}
              onClick={handleDownloadZip}
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" style={{ marginRight: "6px", verticalAlign: "-1px" }}>
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="7 10 12 15 17 10" />
                <line x1="12" y1="15" x2="12" y2="3" />
              </svg>
              {zipLoading ? "Preparing..." : "Download ZIP"}
            </button>
          </div>
        </div>
      </div>

      {error && !isDemo && (
        <div className="container text-center text-danger mb-3 small">
          {error}
        </div>
      )}

      <ImageView
        files={gridFiles}
        readOnly={true}
        favorites={favorites}
        onToggleFavorite={toggleFavorite}
        onDownload={trackDownload}
        defaultLayout={defaultLayout}
        externalLayoutMode={layoutMode}
        hideLayoutSwitcher={true}
      />

      <Modal
        show={showSendModal}
        onHide={() => setShowSendModal(false)}
        centered
      >
        <Modal.Header closeButton>
          <Modal.Title style={{ fontSize: "1.1rem" }}>
            Send Photo Selection to {BRAND.companyName}
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {selectionSent ? (
            <div className="text-center py-3">
              <div className="h5 mb-2">Selection Saved & Copied!</div>
              <p className="text-muted small mb-0">
                Aapki {favorites.length} favorite photos studio dashboard par
                save ho gayi hain aur list clipboard par copy ho gayi hai (aap
                WhatsApp par bhi paste karke bhej sakte hain).
              </p>
            </div>
          ) : (
            <>
              <p className="small text-muted">
                You have selected <strong>{favorites.length}</strong> favorite
                photos for album/editing.
              </p>
              <Form.Group>
                <Form.Label className="small">Your Name</Form.Label>
                <Form.Control
                  type="text"
                  placeholder="e.g. Rahul Sharma"
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                />
              </Form.Group>
            </>
          )}
        </Modal.Body>
        <Modal.Footer>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setShowSendModal(false)}
          >
            Close
          </Button>
          {!selectionSent && (
            <Button
              variant="dark"
              size="sm"
              onClick={handleSubmitSelection}
            >
              Submit & Copy List
            </Button>
          )}
        </Modal.Footer>
      </Modal>

      <footer className="gallery-luxury-footer">
        <img
          src="/client-gallery/acp-logo-header.png"
          alt={BRAND.companyName}
          className="footer-logo"
        />
        <div className="footer-tagline">{BRAND.tagline}</div>
        <div className="footer-divider" />
        <div className="footer-links">
          {BRAND.website && (
            <a
              href={BRAND.website}
              target="_blank"
              rel="noopener noreferrer"
            >
              {BRAND.website.replace(/^https?:\/\//, "").replace(/\/$/, "")}
            </a>
          )}
          <a
            href="https://www.instagram.com/akash.camera/"
            target="_blank"
            rel="noopener noreferrer"
          >
            Instagram
          </a>
          <button
            type="button"
            className="footer-top-btn"
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          >
            Back to top ↑
          </button>
        </div>
      </footer>

      <a
        href="https://wa.me/+918236016009"
        target="_blank"
        rel="noopener noreferrer"
        className="whatsapp-fab"
        aria-label="Chat on WhatsApp"
        title="Chat with Akash Camera on WhatsApp"
      >
        <img src="/client-gallery/whatsapp.svg" alt="WhatsApp" />
      </a>

      {favorites.length > 0 && (
        <div className="floating-selection-bar">
          <span className="floating-selection-text">
            <strong>{favorites.length}</strong>{" "}
            {favorites.length === 1 ? "photo" : "photos"} favorited
          </span>
          <button
            type="button"
            className="floating-selection-link"
            onClick={() => {
              setActiveTab("FAVORITES")
              const el = document.getElementById("gallery-grid-start")
              if (el) el.scrollIntoView({ behavior: "smooth" })
            }}
          >
            View
          </button>
          <button
            type="button"
            className="floating-selection-cta"
            onClick={() => {
              setSelectionSent(false)
              setShowSendModal(true)
            }}
          >
            Send Selection
          </button>
        </div>
      )}
    </div>
  )
}

export async function getServerSideProps({ params, query }) {
  const { folderId: slugOrId } = params
  const savedGallery = await getGalleryBySlug(slugOrId)

  const queryFolderId =
    typeof query.fid === "string" && query.fid.trim()
      ? query.fid.trim()
      : null

  const targetFolderId =
    queryFolderId || (savedGallery ? savedGallery.folderId : slugOrId)

  const { files, albums, folderName, isDemo, error } =
    await fetchDriveFolderPhotos(targetFolderId)

  const title =
    (typeof query.title === "string" && query.title.trim()) ||
    (savedGallery && savedGallery.title) ||
    folderName

  const queryLayout =
    typeof query.layout === "string" &&
    ["masonry", "grid", "editorial"].includes(query.layout)
      ? query.layout
      : null

  return {
    props: {
      files,
      albums,
      title,
      slug: savedGallery ? savedGallery.slug : slugOrId,
      defaultLayout:
        queryLayout || (savedGallery && savedGallery.layout) || "masonry",
      requiresPin: Boolean(savedGallery && savedGallery.pin),
      isDemo,
      error,
    },
  }
}
