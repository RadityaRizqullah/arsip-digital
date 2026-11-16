/** @type {import('next').NextConfig} */
const nextConfig = {
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    unoptimized: true,
  },
  async redirects() {
    return [
      {
        source: "/admin/document",
        destination: "/admin/documents",
        permanent: false,
      },
      {
        source: "/admin/my-documents",
        destination: "/my-documents",
        permanent: false,
      },
    ]
  },
  async rewrites() {
    return [
      {
        source: "/documents/:id/delete-request",
        destination: "/api/documents/:id/delete-request",
      },
      {
        source: "/admin/deletion-requests",
        destination: "/api/admin/deletion-requests",
      },
      {
        source: "/admin/deletion-requests/:id/approve",
        destination: "/api/admin/deletion-requests/:id/approve",
      },
      {
        source: "/admin/deletion-requests/:id/reject",
        destination: "/api/admin/deletion-requests/:id/reject",
      },
      {
        source: "/admin/deletion-requests/:id/restore",
        destination: "/api/admin/deletion-requests/:id/restore",
      },
    ]
  },
}

export default nextConfig
