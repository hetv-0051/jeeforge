/* Runs in <head> before paint so the saved light/dark choice never flashes. */
try { var t = localStorage.getItem('jf_site_theme'); if (t === 'light' || t === 'dark') document.documentElement.setAttribute('data-theme', t); } catch (e) {}
