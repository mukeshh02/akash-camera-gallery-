import { useEffect, useMemo, useState } from "react"
import { useSession } from "next-auth/client"
import { Button } from "react-bootstrap"
import ImageComponent, {
  getDownloadUrl,
  getFallbackFullUrl,
  getFullUrl,
  getThumbUrl,
} from "./ImageComponent"
import useRefreshData from "@/custom-hooks/refresh"
import { toast } from "react-toastify"

export default function ImageView({
  files = [],
  readOnly = false,
  favorites = [],
  onToggleFavorite,
  onDownload,
  externalShowTicks,
  externalSelectedFiles,
  setExternalSelectedFiles,
  defaultLayout = "masonry",
  externalLayoutMode,
  hideLayoutSwitcher = false,
}) {
  const [session] = useSession()
  const [showTicks, setTicks] = useState(false)
  const [hideFiles, btnHide] = useState(false)
  const [deleteFiles, btnDelete] = useState(false)
  const [archiveFiles, btnArchive] = useState(false)
  const [SelectedFiles, setSelectedFiles] = useState([])
  const [isLoading, setLoading] = useState(false)
  const [lightboxIndex, setLightboxIndex] = useState(null)
  const [hdLoadedId, setHdLoadedId] = useState(null)
  const [colCount, setColCount] = useState(4)
  const [layoutMode, setLayoutMode] = useState(defaultLayout || "masonry")
  const activeLayoutMode = externalLayoutMode || layoutMode
  const refreshData = useRefreshData(false)
  toast.configure()

  const activeShowTicks =
    externalShowTicks !== undefined ? externalShowTicks : showTicks
  const activeSelectedFiles =
    externalSelectedFiles !== undefined ? externalSelectedFiles : SelectedFiles
  const activeSetSelectedFiles =
    setExternalSelectedFiles || setSelectedFiles

  useEffect(() => {
    setLayoutMode(defaultLayout || "masonry")
  }, [defaultLayout])

  const changeLayout = (mode) => {
    setLayoutMode(mode)
  }

  useEffect(() => {
    const updateCols = () => {
      const w = window.innerWidth
      if (w >= 1100) setColCount(4)
      else if (w >= 768) setColCount(3)
      else setColCount(2)
    }
    updateCols()
    window.addEventListener("resize", updateCols)
    return () => window.removeEventListener("resize", updateCols)
  }, [])

  // Distribute photos left-to-right into the shortest column for a balanced masonry edge
  const columns = useMemo(() => {
    const cols = Array.from({ length: colCount }, () => [])
    const heights = new Array(colCount).fill(0)

    files.forEach((file, index) => {
      let minIdx = 0
      for (let i = 1; i < colCount; i++) {
        if (heights[i] < heights[minIdx]) minIdx = i
      }
      const w = file?.imageMediaMetadata?.width
      const h = file?.imageMediaMetadata?.height
      const aspectHeight = w && h ? h / w : 1.15
      heights[minIdx] += aspectHeight
      cols[minIdx].push({ file, index })
    })

    return cols
  }, [files, colCount])

  const activeFile =
    lightboxIndex !== null && files[lightboxIndex] ? files[lightboxIndex] : null

  const goNext = () => {
    if (files.length <= 1) return
    setLightboxIndex((prev) => (prev + 1) % files.length)
  }

  const goPrev = () => {
    if (files.length <= 1) return
    setLightboxIndex((prev) => (prev - 1 + files.length) % files.length)
  }

  useEffect(() => {
    if (lightboxIndex === null) return
    const handleKey = (e) => {
      if (e.key === "Escape") setLightboxIndex(null)
      if (e.key === "ArrowRight") goNext()
      if (e.key === "ArrowLeft") goPrev()
    }
    window.addEventListener("keydown", handleKey)
    return () => window.removeEventListener("keydown", handleKey)
  }, [lightboxIndex, files.length])

  // Preload adjacent HD images so Next/Prev feels instant
  useEffect(() => {
    if (lightboxIndex === null || files.length === 0) return
    const preloadIndexes = [
      (lightboxIndex + 1) % files.length,
      (lightboxIndex - 1 + files.length) % files.length,
    ]
    preloadIndexes.forEach((idx) => {
      const f = files[idx]
      if (f) {
        const img = new window.Image()
        img.src = getFullUrl(f)
      }
    })
  }, [lightboxIndex, files])

  const resetToInitialState = () => {
    setLoading(false)
    btnHide(false)
    btnDelete(false)
    btnArchive(false)
    setSelectedFiles([])
    setTicks(false)
  }

  const HandleEdits = async (path, method) => {
    setLoading(true)
    if (SelectedFiles.length) {
      fetch(path, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(SelectedFiles),
      })
        .then(async (res) => {
          toast.success(await res.text())
          refreshData()
          resetToInitialState()
        })
        .catch((err) => {
          console.log(err)
          setLoading(false)
        })
    }
  }

  const isHdReady = activeFile && hdLoadedId === activeFile.id

  return (
    <div className="masonry-wrapper">
      {!readOnly && session && (
        <div
          className="row mb-3"
          style={{ position: "sticky", top: "10px", zIndex: 5 }}
        >
          <div className="mr-auto ml-3">
            <Button
              variant="warning"
              disabled={deleteFiles || archiveFiles}
              className="mr-1"
              onClick={() => {
                setTicks(!showTicks)
                btnHide(!hideFiles)
                setSelectedFiles([])
              }}
            >
              Hide
            </Button>

            <Button
              variant="danger"
              className="mx-1"
              disabled={hideFiles || archiveFiles}
              onClick={() => {
                setTicks(!showTicks)
                setSelectedFiles([])
                btnDelete(!deleteFiles)
              }}
            >
              Delete
            </Button>

            <Button
              variant="dark"
              className="mx-1"
              disabled={hideFiles || deleteFiles}
              onClick={() => {
                setTicks(!showTicks)
                setSelectedFiles([])
                btnArchive(!archiveFiles)
              }}
            >
              Archive
            </Button>
          </div>

          {showTicks && hideFiles && (
            <div className="ml-auto mr-3">
              <Button
                variant="success"
                disabled={isLoading}
                onClick={() => HandleEdits("/client-gallery/api/gdrive/hidefiles", "PUT")}
              >
                {isLoading ? "Hiding .." : "Hide Selected"}
              </Button>
            </div>
          )}
          {showTicks && deleteFiles && (
            <div className="ml-auto mr-3">
              <Button
                variant="danger"
                disabled={isLoading}
                onClick={() => HandleEdits("/client-gallery/api/gdrive/deletefiles", "DELETE")}
              >
                {isLoading ? "Deleting .." : "Delete Selected"}
              </Button>
            </div>
          )}
          {showTicks && archiveFiles && (
            <div className="ml-auto mr-3">
              <Button
                variant="dark"
                disabled={isLoading}
                onClick={() => HandleEdits("/client-gallery/api/gdrive/archivefiles", "PUT")}
              >
                {isLoading ? "Archiving .." : "Archive Selected"}
              </Button>
            </div>
          )}
        </div>
      )}

      {files.length > 0 && !hideLayoutSwitcher && (
        <div className="layout-switcher">
          <button
            type="button"
            className={`layout-pill ${
              activeLayoutMode === "masonry" ? "active" : ""
            }`}
            onClick={() => changeLayout("masonry")}
          >
            Masonry
          </button>
          <button
            type="button"
            className={`layout-pill ${
              activeLayoutMode === "grid" ? "active" : ""
            }`}
            onClick={() => changeLayout("grid")}
          >
            Classic Grid
          </button>
          <button
            type="button"
            className={`layout-pill ${
              activeLayoutMode === "editorial" ? "active" : ""
            }`}
            onClick={() => changeLayout("editorial")}
          >
            Editorial
          </button>
        </div>
      )}

      {files.length === 0 ? (
        <div className="gallery-empty-state">
          <p className="gallery-empty-title">No photos in this collection</p>
          <p className="gallery-empty-sub">
            Switch to another tab or tap the heart icon on any photo to save your
            favorites.
          </p>
        </div>
      ) : activeLayoutMode === "masonry" ? (
        <div className="masonry-columns">
          {columns.map((colItems, cIdx) => (
            <div key={cIdx} className="masonry-column">
              {colItems.map(({ file, index }) => (
                <ImageComponent
                  file={file}
                  key={file.id}
                  showTicks={activeShowTicks}
                  SelectedFiles={activeSelectedFiles}
                  setSelectedFiles={activeSetSelectedFiles}
                  isFavorite={favorites.includes(file.id)}
                  onToggleFavorite={onToggleFavorite}
                  onDownload={onDownload}
                  onOpenLightbox={() => setLightboxIndex(index)}
                />
              ))}
            </div>
          ))}
        </div>
      ) : (
        <div
          className={
            activeLayoutMode === "editorial" ? "editorial-grid" : "uniform-grid"
          }
        >
          {files.map((file, index) => (
            <ImageComponent
              file={file}
              key={file.id}
              showTicks={activeShowTicks}
              SelectedFiles={activeSelectedFiles}
              setSelectedFiles={activeSetSelectedFiles}
              isFavorite={favorites.includes(file.id)}
              onToggleFavorite={onToggleFavorite}
              onDownload={onDownload}
              onOpenLightbox={() => setLightboxIndex(index)}
            />
          ))}
        </div>
      )}

      {activeFile && (
        <div
          className="lightbox-backdrop"
          onClick={() => setLightboxIndex(null)}
        >
          <div className="lightbox-topbar" onClick={(e) => e.stopPropagation()}>
            <span>
              <strong>
                {lightboxIndex + 1} / {files.length}
              </strong>
              {activeFile.name ? ` — ${activeFile.name}` : ""}
              {!isHdReady && (
                <span className="ml-2 text-warning small">Loading HD...</span>
              )}
            </span>
            <div className="d-flex" style={{ gap: "8px" }}>
              {onToggleFavorite && (
                <button
                  type="button"
                  className={`lightbox-btn ${
                    favorites.includes(activeFile.id) ? "is-fav" : ""
                  }`}
                  onClick={() => onToggleFavorite(activeFile.id)}
                >
                  {favorites.includes(activeFile.id)
                    ? "♥ Favorited"
                    : "♡ Favorite"}
                </button>
              )}
              <a
                href={getDownloadUrl(activeFile)}
                target="_blank"
                rel="noopener noreferrer"
                download={activeFile.name || "photo.jpg"}
                className="lightbox-btn"
                onClick={() => onDownload && onDownload()}
              >
                Download
              </a>
              <button
                type="button"
                className="lightbox-btn"
                onClick={() => setLightboxIndex(null)}
              >
                Close (Esc)
              </button>
            </div>
          </div>

          {files.length > 1 && (
            <>
              <button
                type="button"
                className="lightbox-nav prev"
                onClick={(e) => {
                  e.stopPropagation()
                  goPrev()
                }}
                aria-label="Previous photo"
              >
                ‹
              </button>
              <button
                type="button"
                className="lightbox-nav next"
                onClick={(e) => {
                  e.stopPropagation()
                  goNext()
                }}
                aria-label="Next photo"
              >
                ›
              </button>
            </>
          )}

          <div
            className="lightbox-content"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Instant cached thumbnail preview while HD loads */}
            {!isHdReady && (
              <img
                key={`thumb-${activeFile.id}`}
                src={getThumbUrl(activeFile)}
                referrerPolicy="no-referrer"
                alt={activeFile.name || "Preview"}
                className="lightbox-image"
                style={{ opacity: 0.75 }}
              />
            )}
            <img
              key={`hd-${activeFile.id}`}
              src={getFullUrl(activeFile)}
              referrerPolicy="no-referrer"
              alt={activeFile.name || "Full size photo"}
              className="lightbox-image"
              style={{ display: isHdReady ? "block" : "none" }}
              onLoad={() => setHdLoadedId(activeFile.id)}
              onError={(e) => {
                if (!activeFile.fullUrl && !e.currentTarget.dataset.fallback) {
                  e.currentTarget.dataset.fallback = "1"
                  e.currentTarget.src = getFallbackFullUrl(activeFile)
                }
              }}
            />
          </div>
        </div>
      )}
    </div>
  )
}
