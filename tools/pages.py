"""Builds index.html for the public web address: the same one-file system, plus browser security rules.
Usage: python3 tools/pages.py   (run from the repository folder)"""
import subprocess, sys
subprocess.run([sys.executable, 'tools/build.py', 'src', 'index.html'], check=True)
CSP = ("default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; "
       "font-src 'self' data:; connect-src 'self' https://asctcxkbhfigfdggksgi.supabase.co https://nominatim.openstreetmap.org https://router.project-osrm.org; "
       "manifest-src 'self'; worker-src 'self' blob:; base-uri 'none'; form-action 'none'; object-src 'none'; upgrade-insecure-requests")
head = (f'<meta http-equiv="Content-Security-Policy" content="{CSP}">\n'
        '<meta name="referrer" content="no-referrer">\n'
        # GitHub Pages cannot send a frame-ancestors header, so the page refuses to run inside another site's frame
        '<script>if (window.top !== window.self) { document.documentElement.innerHTML = ""; throw new Error("framed"); }</script>\n')
html = open('index.html').read()
html = html.replace('<meta charset="utf-8">', '<meta charset="utf-8">\n' + head, 1)
open('index.html', 'w').write(html)
print('index.html ready', len(html))
