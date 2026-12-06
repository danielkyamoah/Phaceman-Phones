const COOKIE_NAME = 'phaceman_admin';
const REFRESH_COOKIE_NAME = 'phaceman_admin_refresh';
const SESSION_MAX_AGE = 60 * 60 * 24 * 30;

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

function setCookie(request, response, name, value, maxAge) {
    const secure = request.headers['x-forwarded-proto'] === 'https' ? '; Secure' : '';
    return `${name}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`;
}

async function refreshAdminSession(request) {
    const { SUPABASE_URL, SUPABASE_ANON_KEY } = process.env;
    const refreshToken = getCookie(request, REFRESH_COOKIE_NAME);
    if (!SUPABASE_URL || !SUPABASE_ANON_KEY || !refreshToken) return null;

    const refreshResponse = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=refresh_token`, {
        method: 'POST',
        headers: {
            apikey: SUPABASE_ANON_KEY,
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({ refresh_token: refreshToken })
    });

    if (!refreshResponse.ok) return null;
    const session = await refreshResponse.json();
    return session.access_token && session.refresh_token ? session : null;
}

function getCookie(request, name) {
    const cookie = (request.headers.cookie || '')
        .split(';')
        .map((item) => item.trim())
        .find((item) => item.startsWith(`${name}=`));
    return cookie ? decodeURIComponent(cookie.slice(name.length + 1)) : '';
}

export default async function handler(request, response) {
    response.setHeader('Cache-Control', 'no-store');

    try {
        if (request.method === 'POST') {
            const accessToken = String(request.body?.accessToken || '');
            const refreshToken = String(request.body?.refreshToken || '');
            if (!accessToken) return response.status(400).json({ error: 'Missing Supabase access token.' });

            const result = await getSupabaseUser(accessToken);
            if (result.error) return response.status(401).json({ error: result.error });

            const cookies = [setCookie(request, response, COOKIE_NAME, encodeURIComponent(accessToken), SESSION_MAX_AGE)];
            if (refreshToken) cookies.push(setCookie(request, response, REFRESH_COOKIE_NAME, encodeURIComponent(refreshToken), SESSION_MAX_AGE));
            response.setHeader('Set-Cookie', cookies);
            return response.status(200).json({ success: true });
        }

        if (request.method === 'GET') {
            let accessToken = getCookie(request, COOKIE_NAME);
            if (!accessToken) return response.status(401).json({ authenticated: false });

            let result = await getSupabaseUser(accessToken);
            if (result.error) {
                const refreshed = await refreshAdminSession(request);
                if (!refreshed) return response.status(401).json({ authenticated: false });

                result = await getSupabaseUser(refreshed.access_token);
                if (result.error) return response.status(401).json({ authenticated: false });

                response.setHeader('Set-Cookie', [
                    setCookie(request, response, COOKIE_NAME, encodeURIComponent(refreshed.access_token), SESSION_MAX_AGE),
                    setCookie(request, response, REFRESH_COOKIE_NAME, encodeURIComponent(refreshed.refresh_token), SESSION_MAX_AGE)
                ]);
            }

            return response.status(200).json({ authenticated: true });
        }

        if (request.method === 'DELETE') {
            response.setHeader('Set-Cookie', [
                setCookie(request, response, COOKIE_NAME, '', 0),
                setCookie(request, response, REFRESH_COOKIE_NAME, '', 0)
            ]);
            return response.status(200).json({ success: true });
        }

        response.setHeader('Allow', 'GET, POST, DELETE');
        return response.status(405).json({ error: 'Method not allowed.' });
    } catch (error) {
        console.error(error);
        return response.status(500).json({ error: 'Unable to verify authentication.' });
    }
}