import { createClient } from '@supabase/supabase-js';
import { normalizeSiteData, jsonResponse } from './site-data-utils.mjs';

const TABLE_NAME = 'shine_studio_site_data';
const ROW_ID = 'main';

function getSupabaseClient() {
  const supabaseUrl = process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY environment variables.');
  }

  return createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false }
  });
}

export const handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') {
    return jsonResponse(200, { ok: true });
  }

  if (event.httpMethod !== 'POST') {
    return jsonResponse(405, { error: 'Only POST requests are allowed.' });
  }

  const expectedPassword = process.env.ADMIN_PASSWORD || 'shine2026';
  const enteredPassword = event.headers['x-admin-password'] || event.headers['X-Admin-Password'] || '';

  if (enteredPassword !== expectedPassword) {
    return jsonResponse(401, { error: 'Wrong developer password. Website data was not saved online.' });
  }

  try {
    const body = event.body ? JSON.parse(event.body) : {};
    const cleanData = normalizeSiteData(body);
    const supabase = getSupabaseClient();

    const { data, error } = await supabase
      .from(TABLE_NAME)
      .upsert({
        id: ROW_ID,
        data: cleanData,
        updated_at: new Date().toISOString()
      }, { onConflict: 'id' })
      .select('data')
      .single();

    if (error) throw error;

    return jsonResponse(200, normalizeSiteData(data?.data || cleanData));
  } catch (error) {
    console.error('save-site-data Supabase error:', error);
    return jsonResponse(500, { error: 'Could not save website data to Supabase.' });
  }
};
