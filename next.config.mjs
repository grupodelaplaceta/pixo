/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // The 3D engine + physics run entirely on the client.
  images: {
    // No remote images yet — all thumbnails are procedural (CSS/WebGL).
    remotePatterns: [],
  },
};

export default nextConfig;
