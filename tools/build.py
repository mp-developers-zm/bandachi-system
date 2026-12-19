"""Builds the one-file Bandachi system from src/. Usage: python3 build.py SRC_DIR OUT_HTML"""
import sys,os
src,out=sys.argv[1],sys.argv[2]
r=lambda p: open(os.path.join(src,p)).read()
names=[n.strip() for n in r('order.txt').split('\n') if n.strip()]
names=[n for n in names if os.path.exists(os.path.join(src,n+'.js'))]
js='\n'.join(r(n+'.js') for n in names)
html=r('shell-head.html')+'<style>'+r('styles.css')+'</style>'+r('shell-body.html')+'<script>'+js+'</script>'+r('shell-tail.html')
open(out,'w').write(html); print(out,len(html))
