import Head from "next/head"
import Header from "./../components/Header"
import "bootstrap/dist/css/bootstrap.min.css"
import "react-toastify/dist/ReactToastify.min.css"
import "../styles/globals.css"

import { Provider } from "next-auth/client"

const MyApp = ({ Component, pageProps }) => {
  const { session } = pageProps
  const enableAuth = process.env.NEXT_PUBLIC_ENABLE_AUTH === "true"

  const content = (
    <>
      <Head>
        <link rel="icon" href="/client-gallery/favicon.ico" />
        <link rel="shortcut icon" href="/client-gallery/favicon.ico" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Cardo:ital,wght@0,400;0,700;1,400&family=Gilda+Display&family=Inter:wght@300;400;500;600&display=swap"
          rel="stylesheet"
        />
      </Head>
      <Header {...pageProps} />
      <Component {...pageProps} />
    </>
  )

  if (!enableAuth) {
    return content
  }

  return (
    <Provider options={{ site: process.env.NEXTAUTH_URL }} session={session}>
      {content}
    </Provider>
  )
}

export default MyApp
