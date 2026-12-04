const COOKIE_NAME = 'phaceman_admin';

async function getSupabaseUser(accessToken) {
    const { SUPABASE_URL, SUPABASE_ANON_KEY, ADMIN_EMAIL } = process.env;

    if (!SUPABASE_URL || !SUPABASE_ANON_KEY || !ADMIN_EMAIL) {
        return { error: 'Server environment variables are not configured.' };
    }

    const supabaseResponse = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
        headers: {
            Authorization: `Bearer ${accessToken}`,
            apikey: SUPABASE_ANON_KEY
        }
    });

    if (!supabaseResponse.ok) return { error: 'Invalid or expired login.' };

    const user = await supabaseResponse.json();
       const allowedEmails = ADMIN_EMAIL.split(',').map((item) => item.trim().toLowerCase()).filter(Boolean);
    const email = String(user.email || '').trim().toLowerCase();

    if (!allowedEmails.includes(email)) {
        return { error: 'This email is not authorized for admin access.' };
    }

    return { user };
}

function setCookie(request, response, value, maxAge) {
    const secure = request.headers['x-forwarded-proto'] === 'https' ? '; Secure' : '';
    response.setHeader('Set-Cookie', `${COOKIE_NAME}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`);
}

export default async function handler(request, response) {
    response.setHeader('Cache-Control', 'no-store');

    try {
        if (request.method === 'POST') {
            const accessToken = String(request.body?.accessToken || '');
            if (!accessToken) return response.status(400).json({ error: 'Missing Supabase access token.' });

            const result = await getSupabaseUser(accessToken);
            if (result.error) return response.status(401).json({ error: result.error });

            setCookie(request, response, encodeURIComponent(accessToken), 3600);
            return response.status(200).json({ success: true });
        }

        if (request.method === 'GET') {
            const cookie = (request.headers.cookie || '')
                .split(';')
                .map((item) => item.trim())
                .find((item) => item.startsWith(`${COOKIE_NAME}=`));
            const accessToken = cookie ? decodeURIComponent(cookie.slice(COOKIE_NAME.length + 1)) : '';

            if (!accessToken) return response.status(401).json({ authenticated: false });

            const result = await getSupabaseUser(accessToken);
            return response.status(result.error ? 401 : 200).json({ authenticated: !result.error });
        }

        if (request.method === 'DELETE') {
            setCookie(request, response, '', 0);
            return response.status(200).json({ success: true });
        }

        response.setHeader('Allow', 'GET, POST, DELETE');
        return response.status(405).json({ error: 'Method not allowed.' });
    } catch (error) {
        console.error(error);
        return response.status(500).json({ error: 'Unable to verify authentication.' });
    }
}