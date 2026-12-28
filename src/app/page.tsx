import DigestDashboard from '@/components/DigestDashboard';
import { getAllChannels, getRecentVideos } from '@/lib/db';

export const instant = false;

export default async function HomePage() {
  const [videos, channels] = await Promise.all([
    getRecentVideos(60),
    getAllChannels(),
  ]);

  return <DigestDashboard initialVideos={videos} initialChannels={channels} />;
}
