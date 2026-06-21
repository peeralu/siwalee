/** @type {import('next').NextConfig} */
const nextConfig = {
  // Emit a self-contained server bundle (.next/standalone) so the Docker
  // runtime image carries only the traced files instead of full node_modules.
  output: 'standalone',
};

export default nextConfig;
