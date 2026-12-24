import { getStandings, season } from '@/lib/standings';

export async function GET() {
  const standings = await getStandings();
  return Response.json({ season, standings });
}
