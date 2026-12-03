// Used by the Docker HEALTHCHECK (the Dockerfile expected this route, but it
// didn't exist, so the container was always reported unhealthy).
export const dynamic = 'force-dynamic';

export function GET() {
  return Response.json({ status: 'ok', service: 'frontend', timestamp: new Date().toISOString() });
}
