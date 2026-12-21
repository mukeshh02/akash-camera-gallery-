import { Nav, Navbar, Button } from "react-bootstrap"
import { signIn, signOut, useSession } from "next-auth/client"
import { useRouter } from "next/router"
import { BRAND } from "../lib/brand"

export default function Header() {
  const [session] = useSession()
  const router = useRouter()
  const isClientGallery = router.pathname.startsWith("/gallery")

  // Client share links stay minimal and distraction-free (like PicSpot)
  if (isClientGallery) {
    return null
  }

  return (
    <div className="studio-navbar-wrap">
      <div className="studio-shell">
        <Navbar
          collapseOnSelect
          expand="md"
          variant="light"
          style={{ padding: "0.65rem 0" }}
        >
          <Navbar.Brand
            href="/client-gallery"
            className="d-flex align-items-center"
            style={{
              fontWeight: 500,
              fontSize: "0.82rem",
              letterSpacing: "0.24em",
              textTransform: "uppercase",
              color: "#2b2824",
            }}
          >
            <img
              src="/client-gallery/acp-logo-header.png"
              alt={BRAND.companyName}
              style={{
                height: "36px",
                width: "auto",
                filter: "brightness(0) opacity(0.85)",
              }}
            />
          </Navbar.Brand>
        <Navbar.Toggle aria-controls="responsive-navbar-nav" />
        <Navbar.Collapse id="responsive-navbar-nav">
          <Nav activeKey={router.pathname} className="ml-auto">
            {session && (
              <>
                <Nav.Link href="/hiddenfiles">Hidden files</Nav.Link>
                <Nav.Link href="/archivedfiles">Archived files</Nav.Link>
              </>
            )}

            {!session && process.env.NEXT_PUBLIC_ENABLE_AUTH === "true" && (
              <a
                href="/client-gallery/api/auth/signin"
                onClick={(e) => {
                  e.preventDefault()
                  signIn()
                }}
              >
                <Button className="ml-auto" variant="dark" size="sm">
                  Sign in
                </Button>
              </a>
            )}
            {session && (
              <>
                <Nav.Link>
                  <span
                    style={{
                      backgroundImage: `url(${session.user.image})`,
                    }}
                    className="avatar"
                  />
                </Nav.Link>

                <Nav.Link className="email">{session.user.email}</Nav.Link>
                <a
                  href="/client-gallery/api/auth/signout"
                  onClick={() => {
                    signOut()
                  }}
                >
                  <Button className="ml-auto" variant="danger" size="sm">
                    Sign out
                  </Button>
                </a>
              </>
            )}
          </Nav>
        </Navbar.Collapse>
      </Navbar>
      </div>
      <style jsx>{`
        .avatar {
          border-radius: 2rem;
          float: left;
          height: 2.2rem;
          width: 2.2rem;
          background-color: white;
          background-size: cover;
          border: 2px solid #ddd;
        }
        .nav-link,
        a {
          display: flex;
          align-items: center;
        }
      `}</style>
    </div>
  )
}
