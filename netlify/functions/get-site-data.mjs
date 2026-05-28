import { createClient } from '@supabase/supabase-js';
import { getDefaultData, normalizeSiteData, jsonResponse } from './site-data-utils.mjs';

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

export const handler = async () => {
  try {
    const supabase = getSupabaseClient();

    const { data, error } = await supabase
      .from(TABLE_NAME)
      .select('data')
      .eq('id', ROW_ID)
      .maybeSingle();

    if (error) throw error;

    return jsonResponse(200, normalizeSiteData(data?.data || getDefaultData()));
  } catch (error) {
    console.error('get-site-data Supabase error:', error);
    return jsonResponse(200, getDefaultData());
  }
};
