import { useState } from "react"
import { Button } from "react-bootstrap"
import { toast } from "react-toastify"
import ImageView from "./homeImageView"

export default function ArchivedImageView(props) {
  const [showTicks, setTicks] = useState(false)
  const [unarchivefiles, btnUnarchive] = useState(false)
  toast.configure()

  const [SelectedFiles, setSelectedFiles] = useState([])
  const [isLoading, setLoading] = useState(false)

  const resetToInitialState = () => {
    setLoading(false)
    btnUnarchive(false)
    setTicks(false)
    setSelectedFiles([])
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
          props.loadData()
          resetToInitialState()
        })
        .catch((err) => {
          toast.error(err.message)
          setLoading(false)
        })
    }
  }

  return (
    <div className="masonry-wrapper">
      <div
        className="row mb-3"
        style={{ position: "sticky", top: "10px", zIndex: 5 }}
      >
        <div className="mr-auto ml-3">
          <Button
            variant="dark"
            className="mr-1"
            onClick={() => {
              setTicks(!showTicks)
              btnUnarchive(!unarchivefiles)
              setSelectedFiles([])
            }}
          >
            Unarchive
          </Button>
        </div>
        {showTicks && unarchivefiles && (
          <div className="ml-auto mr-3">
            <Button
              variant="success"
              disabled={isLoading}
              onClick={() =>
                HandleEdits("/client-gallery/api/gdrive/un-archivefiles", "PUT")
              }
            >
              {isLoading ? "Unarchiving .." : "Unarchive Selected"}
            </Button>
          </div>
        )}
      </div>

      <ImageView
        files={props.files}
        readOnly={true}
        externalShowTicks={showTicks}
        externalSelectedFiles={SelectedFiles}
        setExternalSelectedFiles={setSelectedFiles}
      />
    </div>
  )
}
