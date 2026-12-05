const COOKIE_NAME = 'phaceman_admin';

function getCookie(request) {
    const cookie = (request.headers.cookie || '')
        .split(';')
        .map((item) => item.trim())
        .find((item) => item.startsWith(`${COOKIE_NAME}=`));
    return cookie ? decodeURIComponent(cookie.slice(COOKIE_NAME.length + 1)) : '';
}

async function requireAdmin(request) {
    const { SUPABASE_URL, SUPABASE_ANON_KEY, ADMIN_EMAIL } = process.env;
    const accessToken = getCookie(request);

    if (!SUPABASE_URL || !SUPABASE_ANON_KEY || !ADMIN_EMAIL || !accessToken) {
        return { error: 'Unauthorized.' };
    }

    const response = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
        headers: {
            Authorization: `Bearer ${accessToken}`,
            apikey: SUPABASE_ANON_KEY
        }
    });

    if (!response.ok) return { error: 'Unauthorized.' };

    const user = await response.json();
    const allowedEmails = ADMIN_EMAIL.split(',').map((item) => item.trim().toLowerCase()).filter(Boolean);
    const email = String(user.email || '').trim().toLowerCase();

    return allowedEmails.includes(email) ? { user } : { error: 'Unauthorized.' };
}

async function supabaseRequest(path, method = 'GET', body, extraHeaders = {}) {
    const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env;
    if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
        throw new Error('Supabase server environment variables are not configured.');
    }

    const response = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
        method,
        headers: {
            apikey: SUPABASE_SERVICE_ROLE_KEY,
            Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
            'Content-Type': 'application/json',
            ...extraHeaders
        },
        body: body === undefined ? undefined : JSON.stringify(body)
    });

    const text = await response.text();
    let data = null;
    if (text) {
        try { data = JSON.parse(text); } catch (_) { data = text; }
    }

    if (!response.ok) {
        const message = data?.message || data?.error || 'Supabase request failed.';
        throw new Error(message);
    }

    return data;
}

export default async function handler(request, response) {
    response.setHeader('Cache-Control', 'no-store');

    try {
        if (request.method === 'POST') {
            const body = request.body || {};
            const productName = String(body.productName || '').trim();
            const category = String(body.category || '').trim();
            const price = String(body.price || '').trim();
            const customerName = String(body.customerName || '').trim();
            const customerPhone = String(body.customerPhone || '').trim();
            const customerLocation = String(body.customerLocation || '').trim();

            if (!productName || !customerName || !customerPhone || !customerLocation) {
                return response.status(400).json({ error: 'Missing required order details.' });
            }

            const inserted = await supabaseRequest('orders', 'POST', {
                product_name: productName,
                category,
                price,
                status: 'New',
                customer_name: customerName,
                customer_phone: customerPhone,
                customer_location: customerLocation
            }, { Prefer: 'return=representation' });

            return response.status(201).json({ order: Array.isArray(inserted) ? inserted[0] : inserted });
        }

        if (request.method === 'GET') {
            const admin = await requireAdmin(request);
            if (admin.error) return response.status(401).json({ error: admin.error });

            const orders = await supabaseRequest('orders?select=*&order=created_at.desc');
            return response.status(200).json({ orders: orders || [] });
        }

        if (request.method === 'DELETE') {
            const admin = await requireAdmin(request);
            if (admin.error) return response.status(401).json({ error: admin.error });

            const id = request.query?.id;
            const path = id ? `orders?id=eq.${encodeURIComponent(id)}` : 'orders?id=not.is.null';
            await supabaseRequest(path, 'DELETE');
            return response.status(200).json({ success: true });
        }

        response.setHeader('Allow', 'GET, POST, DELETE');
        return response.status(405).json({ error: 'Method not allowed.' });
    } catch (error) {
        console.error(error);
        return response.status(500).json({ error: error.message || 'Unable to process orders.' });
    }
}
