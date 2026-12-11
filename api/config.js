'use strict';

// Only the Supabase project URL and public publishable/anon key are returned.
// Never add SUPABASE_SERVICE_ROLE_KEY or another secret to this response.
module.exports = function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ configured: false, error: 'Method not allowed' });
  }

  const url = process.env.SUPABASE_URL || '';
  const anonKey = process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY || '';
  const configured = Boolean(url && anonKey);

  return res.status(configured ? 200 : 503).json({
    configured,
    url: configured ? url : '',
    anonKey: configured ? anonKey : '',
    message: configured ? 'Cloud sync configured.' : 'Supabase environment variables are not configured.'
  });
};
