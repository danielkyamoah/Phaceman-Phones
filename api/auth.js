const COOKIE_NAME = 'phaceman_admin';

async function getSupabaseUser(accessToken) {
    const { SUPABASE_URL, SUPABASE_ANON_KEY } = process.env;

    if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
        return { error: 'Supabase environment variables are not configured.' };
    }

    const supabaseResponse = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
        headers: {
            Authorization: `Bearer ${accessToken}`,
            apikey: SUPABASE_ANON_KEY
        }
    });

    if (!supabaseResponse.ok) return { error: 'Invalid or expired login.' };

    const user = await supabaseResponse.json();
    const allowedEmail = String(process.env.ADMIN_EMAIL || '').trim().toLowerCase();
    const email = String(user.email || '').trim().toLowerCase();

    if (!allowedEmail || email !== allowedEmail) {
        return { error: 'This email is not authorized for admin access.' };
    }

    return { user };
}

export default async function handler(request, response) {
    if (request.method === 'POST') {
        const accessToken = String(request.body?.accessToken || '');

        if (!accessToken) return response.status(400).json({ error: 'Missing Supabase access token.' });

        try {
            const result = await getSupabaseUser(accessToken);
            if (result.error) return response.status(401).json({ error: result.error });

            const secure = request.headers['x-forwarded-proto'] === 'https' ? '; Secure' : '';
            response.setHeader('Set-Cookie', `${COOKIE_NAME}=${encodeURIComponent(accessToken)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=28800${secure}`);
            return response.status(200).json({ success: true });
        } catch (_) {
            return response.status(500).json({ error: 'Unable to verify authentication.' });
        }
    }

    if (request.method === 'GET') {
        const cookieHeader = request.headers.cookie || '';
        const cookie = cookieHeader
            .split(';')
            .map((item) => item.trim())
            .find((item) => item.startsWith(`${COOKIE_NAME}=`));
        const accessToken = cookie ? decodeURIComponent(cookie.split('=').slice(1).join('=')) : '';

        if (!accessToken) return response.status(401).json({ authenticated: false });

        try {
            const result = await getSupabaseUser(accessToken);
            return response.status(result.error ? 401 : 200).json({ authenticated: !result.error });
        } catch (_) {
            return response.status(401).json({ authenticated: false });
        }
    }

    if (request.method === 'DELETE') {
        const secure = request.headers['x-forwarded-proto'] === 'https' ? '; Secure' : '';
        response.setHeader('Set-Cookie', `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`);
        return response.status(200).json({ success: true });
    }

    response.setHeader('Allow', 'GET, POST, DELETE');
    return response.status(405).json({ error: 'Method not allowed.' });
}
