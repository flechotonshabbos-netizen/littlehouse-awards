import 'server-only';

export function isAwardsSameOrigin(request: Request) {
  const url = new URL(request.url);
  const host = request.headers.get('host') ?? url.host;
  const protocol = process.env.VERCEL === '1' ? 'https:' : url.protocol;
  return request.headers.get('origin') === protocol + '//' + host;
}
