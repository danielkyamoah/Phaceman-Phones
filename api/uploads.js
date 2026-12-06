import { randomUUID } from 'node:crypto';

const COOKIE_NAME = 'phaceman_admin';

function getCookie(request, name) {
    const cookie = (request.headers.cookie || '')
        .split(';')
        .map((item) => item.trim())
        .find((item) => item.startsWith(`${name}=`));
    return cookie ? decodeURIComponent(cookie.slice(name.length + 1)) : '';
}

async function requireAdmin(request) {
    const { SUPABASE_URL, SUPABASE_ANON_KEY, ADMIN_EMAIL } = process.env;
    const accessToken = getCookie(request, COOKIE_NAME);
    if (!SUPABASE_URL || !SUPABASE_ANON_KEY || !ADMIN_EMAIL || !accessToken) return false;

    const response = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
        headers: { Authorization: `Bearer ${accessToken}`, apikey: SUPABASE_ANON_KEY }
    });
    if (!response.ok) return false;

    const user = await response.json();
    const allowed = ADMIN_EMAIL.split(',').map((email) => email.trim().toLowerCase()).filter(Boolean);
    return allowed.includes(String(user.email || '').trim().toLowerCase());
}

export default async function handler(request, response) {
    response.setHeader('Cache-Control', 'no-store');

    if (request.method !== 'POST') {
        response.setHeader('Allow', 'POST');
        return response.status(405).json({ error: 'Method not allowed.' });
    }

    if (!(await requireAdmin(request))) {
        return response.status(401).json({ error: 'Unauthorized.' });
    }

    try {
        const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env;
        if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
            return response.status(500).json({ error: 'Supabase upload configuration is missing.' });
        }

        const { kind, fileName, mimeType, base64 } = request.body || {};
        if (!kind || !fileName || !mimeType || !base64) {
            return response.status(400).json({ error: 'Missing upload file.' });
        }

        const isImage = kind === 'image' && /^image\/(jpeg|png|webp|gif)$/i.test(mimeType);
        const isVideo = kind === 'video' && /^video\/(mp4|webm|quicktime)$/i.test(mimeType);
        if (!isImage && !isVideo) {
            return response.status(400).json({ error: 'Unsupported file type.' });
        }

        const fileBuffer = Buffer.from(base64, 'base64');
        const maxSize = 20 * 1024 * 1024;
        if (fileBuffer.length > maxSize) {
            return response.status(400).json({ error: isImage ? 'Image must be 20 MB or smaller.' : 'Video must be 20 MB or smaller.' });
        }

        const bucket = isImage ? 'product-images' : 'product-videos';
        const headers = {
            apikey: SUPABASE_SERVICE_ROLE_KEY,
            Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
            'Content-Type': 'application/json'
        };

        await fetch(`${SUPABASE_URL}/storage/v1/bucket/${bucket}`, { headers }).then(async (bucketResponse) => {
            if (bucketResponse.ok) return;

            await fetch(`${SUPABASE_URL}/storage/v1/bucket`, {
                method: 'POST',
                headers,
                body: JSON.stringify({ id: bucket, name: bucket, public: true, file_size_limit: maxSize })
            });
        });

        const extension = (fileName.split('.').pop() || (isImage ? 'jpg' : 'mp4')).toLowerCase().replace(/[^a-z0-9]/g, '');
        const path = `${Date.now()}-${randomUUID()}.${extension}`;

        const uploadResponse = await fetch(`${SUPABASE_URL}/storage/v1/object/${bucket}/${path}`, {
            method: 'POST',
            headers: {
                apikey: SUPABASE_SERVICE_ROLE_KEY,
                Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
                'Content-Type': mimeType,
                'x-upsert': 'true'
            },
            body: fileBuffer
        });

        if (!uploadResponse.ok) {
            const errorText = await uploadResponse.text();
            return response.status(502).json({ error: errorText || 'Unable to upload file.' });
        }

        const publicUrl = `${SUPABASE_URL}/storage/v1/object/public/${bucket}/${path}`;
        return response.status(201).json({ url: publicUrl });
    } catch (error) {
        console.error(error);
        return response.status(500).json({ error: 'Unable to upload file.' });
    }
}
