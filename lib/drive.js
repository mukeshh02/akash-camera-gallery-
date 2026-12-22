const DEMO_FILES = [
  {
    id: "demo-1",
    name: "Mountain Vows.jpg",
    album: "Ceremony",
    demoUrl:
      "https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=900&q=80",
    fullUrl:
      "https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=1600&q=85",
    imageMediaMetadata: { width: 900, height: 600 },
  },
  {
    id: "demo-2",
    name: "Close Portrait.jpg",
    album: "Portraits",
    demoUrl:
      "https://images.unsplash.com/photo-1511285560929-80b456fea0bc?auto=format&fit=crop&w=900&q=80",
    fullUrl:
      "https://images.unsplash.com/photo-1511285560929-80b456fea0bc?auto=format&fit=crop&w=1600&q=85",
    imageMediaMetadata: { width: 800, height: 1000 },
  },
  {
    id: "demo-3",
    name: "Veil Moment.jpg",
    album: "Portraits",
    demoUrl:
      "https://images.unsplash.com/photo-1522673607200-164d1b6ce486?auto=format&fit=crop&w=900&q=80",
    fullUrl:
      "https://images.unsplash.com/photo-1522673607200-164d1b6ce486?auto=format&fit=crop&w=1600&q=85",
    imageMediaMetadata: { width: 900, height: 650 },
  },
  {
    id: "demo-4",
    name: "Cliffside.jpg",
    album: "Portraits",
    demoUrl:
      "https://images.unsplash.com/photo-1583939003579-730e3918a45a?auto=format&fit=crop&w=900&q=80",
    fullUrl:
      "https://images.unsplash.com/photo-1583939003579-730e3918a45a?auto=format&fit=crop&w=1600&q=85",
    imageMediaMetadata: { width: 750, height: 1050 },
  },
  {
    id: "demo-5",
    name: "Golden Hour.jpg",
    album: "Ceremony",
    demoUrl:
      "https://images.unsplash.com/photo-1529636798458-92182e662485?auto=format&fit=crop&w=900&q=80",
    fullUrl:
      "https://images.unsplash.com/photo-1529636798458-92182e662485?auto=format&fit=crop&w=1600&q=85",
    imageMediaMetadata: { width: 750, height: 1100 },
  },
  {
    id: "demo-6",
    name: "Bouquet.jpg",
    album: "Ceremony",
    demoUrl:
      "https://images.unsplash.com/photo-1519225421980-715cb0215aed?auto=format&fit=crop&w=900&q=80",
    fullUrl:
      "https://images.unsplash.com/photo-1519225421980-715cb0215aed?auto=format&fit=crop&w=1600&q=85",
    imageMediaMetadata: { width: 800, height: 1150 },
  },
  {
    id: "demo-7",
    name: "Ceremony Walk.jpg",
    album: "Ceremony",
    demoUrl:
      "https://images.unsplash.com/photo-1606800052052-a08af7148866?auto=format&fit=crop&w=900&q=80",
    fullUrl:
      "https://images.unsplash.com/photo-1606800052052-a08af7148866?auto=format&fit=crop&w=1600&q=85",
    imageMediaMetadata: { width: 900, height: 600 },
  },
  {
    id: "demo-8",
    name: "First Dance.jpg",
    album: "Reception",
    demoUrl:
      "https://images.unsplash.com/photo-1465495976277-4387d4b0b4c6?auto=format&fit=crop&w=900&q=80",
    fullUrl:
      "https://images.unsplash.com/photo-1465495976277-4387d4b0b4c6?auto=format&fit=crop&w=1600&q=85",
    imageMediaMetadata: { width: 800, height: 1000 },
  },
]

function decodeHtml(str = "") {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
}

async function parsePublicEmbeddedFolder(folderId, albumName = null) {
  const url = `https://drive.google.com/embeddedfolderview?id=${encodeURIComponent(
    folderId
  )}`
  const res = await fetch(url, {
    headers: { "User-Agent": "Mozilla/5.0" },
  })
  if (!res.ok) {
    throw new Error(
      `Public Drive folder returned HTTP ${res.status}. Make sure sharing is "Anyone with the link -> Viewer".`
    )
  }
  const html = await res.text()
  const titleMatch = html.match(/<title>([^<]*)<\/title>/i)
  const folderName = titleMatch ? decodeHtml(titleMatch[1]) : "Client Gallery"

  const files = []
  const subfolders = []

  const entryRegex =
    /<div class="flip-entry" id="entry-([a-zA-Z0-9_-]+)"[\s\S]*?<a href="([^"]+)"[\s\S]*?<div class="flip-entry-title">([^<]*)<\/div>/g
  let match
  while ((match = entryRegex.exec(html)) !== null) {
    const id = match[1]
    const href = match[2]
    const name = decodeHtml(match[3]).trim()

    if (href.includes("/folders/")) {
      subfolders.push({ id, name })
    } else if (href.includes("/file/d/")) {
      files.push({ id, name, album: albumName })
    }
  }

  return { folderName, files, subfolders }
}

function dedupeFilesById(list = []) {
  const seen = new Set()
  return list.filter((f) => {
    if (!f || !f.id) return false
    if (seen.has(f.id)) return false
    seen.add(f.id)
    return true
  })
}

async function fetchPublicDriveWithoutKey(folderId) {
  const root = await parsePublicEmbeddedFolder(folderId, null)
  let allFiles = [...root.files]
  const albums = []

  if (root.subfolders.length > 0) {
    const subs = root.subfolders.slice(0, 10)
    const subResults = await Promise.all(
      subs.map((sub) =>
        parsePublicEmbeddedFolder(sub.id, sub.name).catch(() => ({
          files: [],
        }))
      )
    )
    subs.forEach((sub, idx) => {
      if (subResults[idx].files.length > 0) {
        albums.push(sub.name)
        allFiles = allFiles.concat(subResults[idx].files)
      }
    })
  }

  const uniqueFiles = dedupeFilesById(allFiles)
  return {
    files: uniqueFiles,
    albums,
    folderName: root.folderName || "Client Gallery",
    isDemo: false,
    error:
      uniqueFiles.length === 0
        ? "No photos found. Check that folder is shared as 'Anyone with the link'."
        : null,
  }
}

async function getOAuthAccessToken() {
  const clientId = process.env.DB_FOLDER_CLIENT_ID
  const clientSecret = process.env.DB_FOLDER_CLIENT_SECRET
  const refreshToken = process.env.REFRESH_TOKEN

  if (!clientId || !clientSecret || !refreshToken) {
    return process.env.ACCESS_TOKEN || null
  }

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: "refresh_token",
    }).toString(),
  })

  if (!res.ok) {
    return process.env.ACCESS_TOKEN || null
  }
  const data = await res.json()
  return data.access_token || process.env.ACCESS_TOKEN || null
}

async function listImagesInFolder(folderId, { headers, keyParam, albumName }) {
  const q = encodeURIComponent(
    `'${folderId}' in parents and mimeType contains 'image/' and trashed = false`
  )
  const listUrl =
    `https://www.googleapis.com/drive/v3/files` +
    `?q=${q}` +
    `&fields=${encodeURIComponent("files(id,name,mimeType,imageMediaMetadata,thumbnailLink)")}` +
    `&orderBy=name&pageSize=200&supportsAllDrives=true&includeItemsFromAllDrives=true${keyParam}`

  const res = await fetch(listUrl, { headers })
  if (!res.ok) {
    const errBody = await res.text()
    throw new Error(`Drive API (${res.status}): ${errBody}`)
  }
  const data = await res.json()
  return (data.files || []).map((f) => ({
    ...f,
    album: albumName || null,
  }))
}

/**
 * Fetches image files (and subfolder albums) from a Google Drive folder
 * using API Key, OAuth2, OR direct public embeddedfolderview (no API key needed).
 * Falls back to demo images when no folderId is provided or folderId === "demo".
 */
export async function fetchDriveFolderPhotos(folderId) {
  const targetFolderId = folderId || process.env.MAIN_FOLDER
  const apiKey = process.env.GOOGLE_DRIVE_API_KEY
  const accessToken = apiKey ? null : await getOAuthAccessToken()

  if (targetFolderId === "demo" || !targetFolderId) {
    return {
      files: DEMO_FILES,
      albums: ["Ceremony", "Portraits", "Reception"],
      folderName: "Sample Wedding Gallery",
      isDemo: true,
      error: null,
    }
  }

  // No API key? Use public Google Drive embeddedfolderview directly!
  if (!apiKey && !accessToken) {
    try {
      return await fetchPublicDriveWithoutKey(targetFolderId)
    } catch (err) {
      return {
        files: [],
        albums: [],
        folderName: "Client Gallery",
        isDemo: false,
        error: err?.message || "Could not load public Google Drive folder",
      }
    }
  }

  const headers = accessToken ? { Authorization: `Bearer ${accessToken}` } : {}
  const keyParam = apiKey ? `&key=${encodeURIComponent(apiKey)}` : ""

  try {
    const metaUrl =
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(targetFolderId)}` +
      `?fields=id,name&supportsAllDrives=true${keyParam}`

    const subfoldersQ = encodeURIComponent(
      `'${targetFolderId}' in parents and mimeType = 'application/vnd.google-apps.folder' and trashed = false`
    )
    const subfoldersUrl =
      `https://www.googleapis.com/drive/v3/files` +
      `?q=${subfoldersQ}&fields=files(id,name)&orderBy=name&pageSize=20&supportsAllDrives=true&includeItemsFromAllDrives=true${keyParam}`

    const [metaRes, rootFiles, subfoldersRes] = await Promise.all([
      fetch(metaUrl, { headers }).catch(() => null),
      listImagesInFolder(targetFolderId, {
        headers,
        keyParam,
        albumName: null,
      }),
      fetch(subfoldersUrl, { headers }).catch(() => null),
    ])

    let folderName = "Client Gallery"
    if (metaRes && metaRes.ok) {
      const metaData = await metaRes.json()
      if (metaData?.name) folderName = metaData.name
    }

    let albums = []
    let allFiles = [...rootFiles]

    if (subfoldersRes && subfoldersRes.ok) {
      const subData = await subfoldersRes.json()
      const subfolders = (subData.files || []).slice(0, 10)
      if (subfolders.length > 0) {
        albums = subfolders.map((s) => s.name)
        const subResults = await Promise.all(
          subfolders.map((sub) =>
            listImagesInFolder(sub.id, {
              headers,
              keyParam,
              albumName: sub.name,
            }).catch(() => [])
          )
        )
        for (const list of subResults) {
          allFiles = allFiles.concat(list)
        }
      }
    }

    return {
      files: dedupeFilesById(allFiles),
      albums,
      folderName,
      isDemo: false,
      error: null,
    }
  } catch (err) {
    console.error("Drive API error:", err?.message || err)
    return {
      files: [],
      albums: [],
      folderName: "Client Gallery",
      isDemo: false,
      error: err?.message || "Failed to load Google Drive folder",
    }
  }
}
