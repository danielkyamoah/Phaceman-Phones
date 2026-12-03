export default async function handler(request, response) {
    const { ADMIN_PASSWORD, ADMIN_SESSION_SECRET } = process.env;

    if (!ADMIN_PASSWORD || !ADMIN_SESSION_SECRET) {
        return response.status(500).json({ error: 'Authentication environment variables are not configured.' });
    }

    if (request.method === 'POST') {
        const password = String(request.body?.password || '');

        if (password !== ADMIN_PASSWORD) {
            return response.status(401).json({ error: 'Incorrect password.' });
        }

        const secure = request.headers['x-forwarded-proto'] === 'https' ? '; Secure' : '';
        response.setHeader('Set-Cookie', `phaceman_admin=${encodeURIComponent(ADMIN_SESSION_SECRET)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=28800${secure}`);
        return response.status(200).json({ success: true });
    }

    if (request.method === 'GET') {
        const cookieHeader = request.headers.cookie || '';
        const cookie = cookieHeader
            .split(';')
            .map((item) => item.trim())
            .find((item) => item.startsWith('phaceman_admin='));

        const value = cookie ? decodeURIComponent(cookie.split('=').slice(1).join('=')) : '';
        return response.status(value === ADMIN_SESSION_SECRET ? 200 : 401).json({ authenticated: value === ADMIN_SESSION_SECRET });
    }

    if (request.method === 'DELETE') {
        const secure = request.headers['x-forwarded-proto'] === 'https' ? '; Secure' : '';
        response.setHeader('Set-Cookie', `phaceman_admin=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`);
        return response.status(200).json({ success: true });
    }

    response.setHeader('Allow', 'GET, POST, DELETE');
    return response.status(405).json({ error: 'Method not allowed.' });
}
