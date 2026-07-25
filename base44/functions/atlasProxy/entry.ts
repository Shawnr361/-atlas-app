import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

const INTERCEPT_SCRIPT = `<script>
(function(){
function nav(u){try{window.parent.postMessage({type:'atlas_navigate',url:u},'*')}catch(e){}}
document.addEventListener('click',function(e){
var l=e.target.closest&&e.target.closest('a[href]');
if(l){var h=l.getAttribute('href');if(!h||h.charAt(0)==='#'||h.indexOf('javascript:')===0)return;
e.preventDefault();e.stopPropagation();
try{nav(new URL(h,document.baseURI).href)}catch(x){}}
},true);
document.addEventListener('submit',function(e){
var f=e.target;if(!f||f.tagName!=='FORM')return;
e.preventDefault();e.stopPropagation();
var a=f.getAttribute('action')||document.baseURI;
try{var r=new URL(a,document.baseURI).href;
if((f.method||'get').toLowerCase()==='get'){var p=new URLSearchParams();
new FormData(f).forEach(function(v,k){p.append(k,v)});
var q=p.toString();if(q)r=r.split('?')[0]+'?'+q}
nav(r)}catch(x){}
},true);
})();
</script>`;

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    let targetUrl;
    if (req.method === 'POST') {
      const body = await req.json();
      targetUrl = body.url;
    } else {
      const u = new URL(req.url);
      targetUrl = u.searchParams.get('url');
    }

    if (!targetUrl) return Response.json({ error: 'URL required' }, { status: 400 });

    // Normalize URL
    if (!/^https?:\/\//i.test(targetUrl)) {
      if (/^[a-z0-9-]+\.[a-z]{2,}/i.test(targetUrl)) {
        targetUrl = `https://${targetUrl}`;
      } else {
        targetUrl = `https://www.google.com/search?q=${encodeURIComponent(targetUrl)}`;
      }
    }

    const response = await fetch(targetUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
      },
      redirect: 'follow',
      signal: AbortSignal.timeout(10000),
    });

    const contentType = response.headers.get('content-type') || 'text/html';

    // Non-HTML — return redirect URL for direct loading
    if (!contentType.includes('text/html') && !contentType.includes('application/xhtml')) {
      return Response.json({ success: false, redirect: response.url || targetUrl, error: 'Non-HTML content' });
    }

    let html = await response.text();

    // Strip CSP meta tags that could block our injected script
    html = html.replace(/<meta[^>]+http-equiv=["']?content-security-policy["']?[^>]*>/gi, '');

    // Inject <base> tag so relative URLs (CSS, JS, images) resolve to the original site
    const baseTag = `<base href="${targetUrl}">`;
    if (/<head[^>]*>/i.test(html)) {
      html = html.replace(/<head[^>]*>/i, (match) => `${match}${baseTag}`);
    } else if (/<html[^>]*>/i.test(html)) {
      html = html.replace(/<html[^>]*>/i, (match) => `${match}<head>${baseTag}</head>`);
    } else {
      html = `${baseTag}${html}`;
    }

    // Inject link/form interception script so clicks navigate through the proxy
    if (/<\/body>/i.test(html)) {
      html = html.replace(/<\/body>/i, `${INTERCEPT_SCRIPT}</body>`);
    } else if (/<\/head>/i.test(html)) {
      html = html.replace(/<\/head>/i, `${INTERCEPT_SCRIPT}</head>`);
    } else {
      html = html + INTERCEPT_SCRIPT;
    }

    return Response.json({ success: true, html, url: targetUrl, finalUrl: response.url });
  } catch (error) {
    return Response.json({ success: false, error: error.message }, { status: 500 });
  }
});