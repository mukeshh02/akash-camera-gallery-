import { useState } from "react"
import { FormCheck } from "react-bootstrap"

export function getThumbUrl(file) {
  if (file.demoUrl) return file.demoUrl
  return `https://lh3.googleusercontent.com/d/${file.id}=w480`
}

export function getFallbackThumbUrl(file) {
  if (file.demoUrl) return file.demoUrl
  return `https://drive.google.com/thumbnail?id=${file.id}&sz=w800`
}

export function getFullUrl(file) {
  if (file.fullUrl) return file.fullUrl
  return `https://lh3.googleusercontent.com/d/${file.id}=w1600`
}

export function getFallbackFullUrl(file) {
  if (file.fullUrl) return file.fullUrl
  return `https://drive.google.com/thumbnail?id=${file.id}&sz=w1600`
}

export function getDownloadUrl(file) {
  if (file.fullUrl) return file.fullUrl
  return `https://drive.google.com/uc?export=download&id=${file.id}`
}

export default function ImageComponent({
  file,
  showTicks,
  SelectedFiles,
  setSelectedFiles,
  onOpenLightbox,
  isFavorite = false,
  onToggleFavorite,
  onDownload,
}) {
  const isSelected = SelectedFiles.includes(file.id)
  const [imgSrc, setImgSrc] = useState(getThumbUrl(file))
  const [retryStep, setRetryStep] = useState(0)

  const handleImgError = () => {
    if (file.demoUrl) return
    if (retryStep === 0) {
      setRetryStep(1)
      setImgSrc(getFallbackThumbUrl(file))
    } else if (retryStep === 1) {
      setRetryStep(2)
      setTimeout(() => {
        setImgSrc(`${getThumbUrl(file)}&t=${Date.now()}`)
      }, 800)
    }
  }

  return (
    <div
      className="masonry-item"
      style={{
        cursor: showTicks ? "pointer" : "zoom-in",
        outline: isSelected ? "3px solid #111827" : "none",
      }}
      onClick={() => {
        if (showTicks) {
          setSelectedFiles(
            isSelected
              ? SelectedFiles.filter((i) => i !== file.id)
              : [...SelectedFiles, file.id]
          )
        } else if (onOpenLightbox) {
          onOpenLightbox(file)
        }
      }}
    >
      <img
        src={imgSrc}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        onError={handleImgError}
        alt={file.name || "Gallery photo"}
      />

      {!showTicks && onToggleFavorite && (
        <button
          type="button"
          className={`masonry-fav-btn ${isFavorite ? "is-fav" : ""}`}
          onClick={(e) => {
            e.stopPropagation()
            onToggleFavorite(file.id)
          }}
          title={isFavorite ? "Remove from Favorites" : "Add to Favorites"}
          aria-label="Toggle favorite"
        >
          <svg
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill={isFavorite ? "currentColor" : "none"}
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
          </svg>
        </button>
      )}

      {!showTicks && file.name && (
        <div className="masonry-item-caption" title={file.name}>
          {file.name.replace(/\.[a-z0-9]+$/i, "")}
        </div>
      )}

      {!showTicks && (
        <div
          className="masonry-item-actions"
          onClick={(e) => e.stopPropagation()}
        >
          <a
            href={getDownloadUrl(file)}
            target="_blank"
            rel="noopener noreferrer"
            download={file.name || "photo.jpg"}
            className="masonry-action-btn"
            title="Download photo"
            onClick={() => onDownload && onDownload()}
          >
            <svg
              width="13"
              height="13"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="7 10 12 15 17 10" />
              <line x1="12" y1="15" x2="12" y2="3" />
            </svg>
          </a>
        </div>
      )}

      {showTicks && (
        <FormCheck
          type="checkbox"
          name="hide"
          checked={isSelected}
          readOnly
          style={{
            position: "absolute",
            right: "12px",
            bottom: "12px",
          }}
        />
      )}
    </div>
  )
}
