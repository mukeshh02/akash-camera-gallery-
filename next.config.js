module.exports = {
  basePath: "/client-gallery",
  images: {
    domains: ["drive.google.com", "lh3.googleusercontent.com"],
  },
  async redirects() {
    return [
      {
        source: "/",
        destination: "/client-gallery",
        basePath: false,
        permanent: false,
      },
    ]
  },
}
