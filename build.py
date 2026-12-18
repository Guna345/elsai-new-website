#!/usr/bin/env python3
"""Builds dist/index.html — ONE self-contained file (classic script, no modules, no fetches),
so it works by double-clicking it (file://). Needs esbuild: npm i esbuild"""
import subprocess, re, os, sys
here = os.path.dirname(os.path.abspath(__file__))
esbuild = sys.argv[1] if len(sys.argv) > 1 else 'esbuild'
js = subprocess.check_output([esbuild, os.path.join(here, 'js/main.js'), '--bundle', '--minify', '--format=iife',
        '--alias:three=' + os.path.join(here, 'vendor/three.module.js'), '--target=es2020', '--legal-comments=none'], text=True)
js = js.replace('</script', '<\\/script')
html = open(os.path.join(here, 'index.html')).read()
html = re.sub(r'<script type="importmap">.*?</script>\s*', '', html, flags=re.S)
html = html.replace('<script type="module" src="./js/main.js"></script>',
  '<script>window.addEventListener("error",function(e){var n=document.getElementById("nogl");if(n){n.classList.add("show");n.querySelector("p").textContent="Something went wrong starting the 3D scene.";n.querySelectorAll("p")[1].textContent=String(e.message)}});</script>\n<script>' + js + '</script>')
os.makedirs(os.path.join(here, 'dist'), exist_ok=True)
open(os.path.join(here, 'dist/index.html'), 'w').write(html)
print('dist/index.html', round(len(html) / 1024), 'KB')
