export default function handler(request, response) {
    const { SUPABASE_URL, SUPABASE_ANON_KEY } = process.env;
    response.setHeader('Cache-Control', 'no-store');

    if (request.method !== 'GET') {
        response.setHeader('Allow', 'GET');
        return response.status(405).json({ error: 'Method not allowed.' });
    }

    if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
        return response.status(500).json({ error: 'Supabase environment variables are not configured.' });
    }

    return response.status(200).json({
        supabaseUrl: SUPABASE_URL,
        supabaseAnonKey: SUPABASE_ANON_KEY
    });
}