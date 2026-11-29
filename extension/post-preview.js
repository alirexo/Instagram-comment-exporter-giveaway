// Runs only in the user-selected Instagram post tab. No general feed or profile collection.
export async function readPostPreview(post) {
  const current=location.pathname.match(/^\/(?:p|reel|reels)\/([A-Za-z0-9_-]+)/)?.[1];
  const base={post,url:`https://www.instagram.com/p/${post}/`,title:'',caption:'',thumbnail:'',owner:'',metadataStatus:'unavailable'};
  if(document.querySelector('input[type="password"]')||current!==post||/\/accounts\/login|\/challenge\/|\/checkpoint\//.test(location.pathname))return {...base,metadataStatus:'login'};
  const meta=name=>document.querySelector(`meta[property="${name}"],meta[name="${name}"]`)?.content||'';
  const ogPost=meta('og:url').match(/\/(?:p|reel|reels)\/([A-Za-z0-9_-]+)/)?.[1];
  const articles=[...document.querySelectorAll('article')];
  const article=articles.find(a=>[...a.querySelectorAll('a[href]')].some(n=>new RegExp(`/(?:p|reel|reels)/${post}/`).test(n.getAttribute('href'))))||(articles.length===1&&![...articles[0].querySelectorAll('a[href]')].some(a=>/\/(?:p|reel|reels)\/[A-Za-z0-9_-]+\//.test(a.getAttribute('href')||''))?articles[0]:null);
  let title=ogPost===post?meta('og:title'):'';
  let caption=article?.querySelector('h1')?.textContent?.trim()||(ogPost===post?meta('og:description'):'');
  let thumbnail=ogPost===post?meta('og:image'):'';
  const ownerNode=article&&[...article.querySelectorAll('a[href]')].find(a=>/^\/[A-Za-z0-9._]{1,30}\/?$/.test(a.getAttribute('href')||''));
  let owner=ownerNode?.getAttribute('href').replaceAll('/','')||'';
  if(!thumbnail&&article){const image=[...article.querySelectorAll('img')].find(img=>(img.naturalWidth||img.width)>=200);thumbnail=image?.currentSrc||image?.src||'';}
  // Read JSON already delivered with the page. Match the exact shortcode before accepting a node.
  // Bounded traversal avoids unbounded scans and never executes remote script content.
  if(!thumbnail||!caption) {
    let examined=0,totalBytes=0;
    for(const script of document.querySelectorAll('script[type="application/json"]')) {
      const text=script.textContent||'';totalBytes+=text.length;
      if(text.length>5000000||totalBytes>15000000)continue;
      let data;try{data=JSON.parse(text);}catch{continue;}
      const stack=[data];
      while(stack.length&&examined++<25000) {
        const node=stack.pop();if(!node||typeof node!=='object')continue;
        if(node.code===post||node.shortcode===post) {
          owner=String(node.user?.username||node.owner?.username||owner);
          caption=String(node.caption?.text||node.edge_media_to_caption?.edges?.[0]?.node?.text||caption);
          thumbnail=String(node.image_versions2?.candidates?.[0]?.url||node.display_url||node.thumbnail_src||node.carousel_media?.[0]?.image_versions2?.candidates?.[0]?.url||thumbnail);
          if(owner&&!title)title='@'+owner;
          if(thumbnail&&caption)break;
        }
        if(Array.isArray(node)) {for(const child of node)if(child&&typeof child==='object')stack.push(child);}
        else for(const value of Object.values(node))if(value&&typeof value==='object')stack.push(value);
      }
      if((thumbnail&&caption)||examined>=25000)break;
    }
  }
  return {...base,title:title.slice(0,240),caption:caption.slice(0,2000),thumbnail,owner:owner.slice(0,30),metadataStatus:thumbnail||caption||title?'ready':'unavailable'};
}
