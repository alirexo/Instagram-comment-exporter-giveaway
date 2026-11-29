import {t,number as n} from './i18n.js';

// Upload a static banner to this address. A missing or invalid image leaves no visible slot.
export const AD_IMAGE_URL='https://aliatabak.ir/ads/rexo-giveaway.png';
const CLOSE_DELAY_MS=3000;
let initialized=false,visible=false,shownAt=0,countdown;
const $=id=>document.getElementById(id);

export function renderAd(){
  if(!visible)return;
  const image=$('ad-image').querySelector('img');if(image)image.alt=t('adImageAlt');
  const remaining=Math.max(0,Math.ceil((CLOSE_DELAY_MS-(performance.now()-shownAt))/1000));
  $('ad-close').disabled=remaining>0;
  $('ad-close-text').textContent=remaining?t('adCloseCountdown',{seconds:n(remaining)}):t('adClose');
  $('ad-close').setAttribute('aria-label',remaining?t('adCloseCountdown',{seconds:n(remaining)}):t('adClose'));
  if(!remaining){clearInterval(countdown);countdown=undefined;}
}

export async function initializeAd(){
  if(initialized)return;initialized=true;
  try{const saved=await chrome.storage.session.get('dismissedAdImage');if(saved.dismissedAdImage===AD_IMAGE_URL)return;}catch{}
  const image=new Image();let settled=false;
  image.alt=t('adImageAlt');image.referrerPolicy='no-referrer';image.decoding='async';
  const fail=()=>{if(settled)return;settled=true;clearTimeout(timeout);image.removeAttribute('src');$('ad-banner').hidden=true;};
  const timeout=setTimeout(fail,10000);
  image.addEventListener('error',fail,{once:true});
  image.addEventListener('load',()=>{
    if(settled)return;
    if(!image.naturalWidth||!image.naturalHeight){fail();return;}
    settled=true;clearTimeout(timeout);$('ad-image').replaceChildren(image);
    $('ad-banner').hidden=false;visible=true;shownAt=performance.now();renderAd();countdown=setInterval(renderAd,100);
  },{once:true});
  $('ad-close').addEventListener('click',()=>{
    if(!visible||performance.now()-shownAt<CLOSE_DELAY_MS)return;
    visible=false;clearInterval(countdown);$('ad-banner').hidden=true;$('ad-image').replaceChildren();
    chrome.storage.session.set({dismissedAdImage:AD_IMAGE_URL}).catch(()=>{});
  });
  image.src=AD_IMAGE_URL;
}
