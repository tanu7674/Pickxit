/* Visit statistics. Google Analytics loads only on the live site, and only after the visitor presses "Allow".
   The answer is kept in this browser. "Cookie choice" in the page footer opens the question again. */
(function(){
  var KEY='pikxit-statistics', ID='G-G4Y4B8BFVW', live=/(^|\.)pikxit\.com$/.test(location.hostname);
  function get(){ try{ return localStorage.getItem(KEY); }catch(e){ return null; } }
  function set(v){ try{ localStorage.setItem(KEY,v); }catch(e){} }
  function start(){
    window['ga-disable-'+ID]=false;
    if(!live||window.gtag) return;
    var s=document.createElement('script'); s.async=true; s.src='https://www.googletagmanager.com/gtag/js?id='+ID; document.head.appendChild(s);
    window.dataLayer=window.dataLayer||[]; window.gtag=function(){dataLayer.push(arguments);};
    gtag('js',new Date()); gtag('config',ID);
  }
  function stop(){
    window['ga-disable-'+ID]=true;
    document.cookie.split(';').forEach(function(c){
      var n=c.split('=')[0].trim();
      if(/^_ga/.test(n)) ['','; domain=pikxit.com','; domain=.pikxit.com','; domain='+location.hostname].forEach(function(d){ document.cookie=n+'=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/'+d; });
    });
  }
  function close(bar){ bar.remove(); document.body.style.paddingBottom=''; }
  function ask(focus){
    if(document.getElementById('cookieBar')) return;
    var hi=document.documentElement.lang==='hi', bar=document.createElement('div');
    bar.id='cookieBar'; bar.setAttribute('role','region'); bar.setAttribute('aria-label',hi?'कुकी की पसंद':'Cookie choice');
    bar.innerHTML=(hi
      ?'<p>क्या हम Google Analytics की कुकी से गिन सकते हैं कि साइट कितनी इस्तेमाल होती है? आपकी फोटो कभी नहीं भेजी जाती। <a href="/privacy.html">Privacy</a></p><div><button type="button">नहीं</button><button type="button">हां, ठीक है</button></div>'
      :'<p>May we use Google Analytics cookies to count visits and downloads? Your photo is never sent. <a href="/privacy.html">Privacy</a></p><div><button type="button">No thanks</button><button type="button">Allow</button></div>');
    var b=bar.querySelectorAll('button');
    b[0].onclick=function(){ set('no'); stop(); close(bar); };
    b[1].onclick=function(){ set('yes'); start(); close(bar); };
    document.body.appendChild(bar);
    document.body.style.paddingBottom=bar.offsetHeight+'px';   // so it never hides the end of the page
    if(focus) b[0].focus();
  }
  if(get()==='yes') start();
  document.addEventListener('DOMContentLoaded',function(){
    if(!get()) ask(false);
    document.querySelectorAll('[data-cookies]').forEach(function(l){ l.addEventListener('click',function(){ ask(true); }); });
  });
})();
