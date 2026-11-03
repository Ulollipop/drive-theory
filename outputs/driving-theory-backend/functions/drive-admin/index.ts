import { createClient } from 'npm:@supabase/supabase-js@2.117.1';
import { createAdminHandler } from './handler.mjs';

// These secrets stay in the Edge Function. Never copy them into public-config.js.
const client=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,{
  auth:{persistSession:false,autoRefreshToken:false}
});
Deno.serve(createAdminHandler({
  client,
  allowedOrigins:(Deno.env.get('DRIVE_ALLOWED_ORIGINS')||'https://drive-theory-practice.vercel.app').split(',').map(x=>x.trim()),
  usernameDomain:Deno.env.get('DRIVE_USERNAME_DOMAIN')||'students.drive-theory.invalid'
}));
