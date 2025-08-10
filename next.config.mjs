/** @type {import('next').NextConfig} */
const nextConfig = {
  // Produce a minimal standalone server output suitable for Docker images
  output: 'standalone',
  experimental: {
    typedRoutes: true
  },
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: '**.radio-browser.info' },
      { protocol: 'https', hostname: '**.radiobrowser.org' },
      { protocol: 'https', hostname: '**.fastly.net' },
      { protocol: 'https', hostname: '**.flagcdn.com' },
      { protocol: 'https', hostname: 'images.unsplash.com' }
    ]
  }
}

export default nextConfig
