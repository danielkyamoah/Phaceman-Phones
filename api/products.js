async function supabaseRequest(path, method = 'GET', body, extraHeaders = {}) {
    const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env;
    if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
        throw new Error('Supabase environment variables are not configured.');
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

function getCookie(request, name) {
    return (request.headers.cookie || '')
        .split(';')
        .map(item => item.trim())
        .find(item => item.startsWith(`${name}=`))
        ?.slice(name.length + 1) || '';
}

async function requireAdmin(request) {
    const { SUPABASE_URL, SUPABASE_ANON_KEY, ADMIN_EMAIL } = process.env;
    const accessToken = decodeURIComponent(getCookie(request, 'phaceman_admin'));
    if (!SUPABASE_URL || !SUPABASE_ANON_KEY || !ADMIN_EMAIL || !accessToken) return false;

    const response = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
        headers: { Authorization: `Bearer ${accessToken}`, apikey: SUPABASE_ANON_KEY }
    });
    if (!response.ok) return false;

    const user = await response.json();
    const allowed = ADMIN_EMAIL.split(',').map(email => email.trim().toLowerCase()).filter(Boolean);
    return allowed.includes(String(user.email || '').trim().toLowerCase());
}

export default async function handler(request, response) {
    response.setHeader('Cache-Control', 'no-store');

    try {
        if (request.method === 'GET') {
            const products = await supabaseRequest('products?select=*&order=created_at.desc');
            return response.status(200).json({ products: products || [] });
        }

        if (!(await requireAdmin(request))) {
            return response.status(401).json({ error: 'Unauthorized.' });
        }

        if (request.method === 'POST') {
            const body = request.body || {};
            const product = {
                name: String(body.name || '').trim(),
                category: String(body.category || '').trim(),
                price: String(body.price || '').trim(),
                condition: String(body.condition || '').trim(),
                details: String(body.details || '').trim(),
                image: String(body.image || '').trim(),
                video: String(body.video || '').trim()
            };
            if (!product.name || !product.category || !product.price) {
                return response.status(400).json({ error: 'Missing required product details.' });
            }
            const inserted = await supabaseRequest('products', 'POST', product, { Prefer: 'return=representation' });
            return response.status(201).json({ product: Array.isArray(inserted) ? inserted[0] : inserted });
        }

        if (request.method === 'PATCH') {
            const id = request.query?.id;
            if (!id) return response.status(400).json({ error: 'Missing product id.' });
            const body = request.body || {};
            const product = {
                name: String(body.name || '').trim(),
                category: String(body.category || '').trim(),
                price: String(body.price || '').trim(),
                condition: String(body.condition || '').trim(),
                details: String(body.details || '').trim(),
                image: String(body.image || '').trim(),
                video: String(body.video || '').trim()
            };
            const updated = await supabaseRequest(`products?id=eq.${encodeURIComponent(id)}`, 'PATCH', product, { Prefer: 'return=representation' });
            return response.status(200).json({ product: Array.isArray(updated) ? updated[0] : updated });
        }

        if (request.method === 'DELETE') {
            const id = request.query?.id;
            if (!id) return response.status(400).json({ error: 'Missing product id.' });
            await supabaseRequest(`products?id=eq.${encodeURIComponent(id)}`, 'DELETE');
            return response.status(200).json({ success: true });
        }

        response.setHeader('Allow', 'GET, POST, PATCH, DELETE');
        return response.status(405).json({ error: 'Method not allowed.' });
    } catch (error) {
        console.error(error);
        return response.status(500).json({ error: error.message || 'Unable to process products.' });
    }
}
