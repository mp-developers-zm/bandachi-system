/* core/server-config */
/* Bandachi's database: the Bandachi part of the iSell Supabase project (its own schema; iSell untouched).
   Only the address and the publishable key are here. Both are public by design: the server checks
   every read and write against the signed-in person's role. No secret key is ever in the page. */
window.B_SERVER = window.B_SERVER || { url: 'https://asctcxkbhfigfdggksgi.supabase.co', key: 'sb_publishable_JTrh7-6VogQwvCbNBntjeA_0HixxcgV' };
