/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  eslint: { ignoreDuringBuilds: true },
  // Lets the sandbox preview host load /_next/* assets in dev.
  allowedDevOrigins: ['*.e2b.app'],
};
export default nextConfig;
