
/* ============================================
   LAYANAN DRIVER - FRONTEND
   ============================================ */

// TEMA
const themeToggle=document.getElementById('themeToggle');
const themeIcon=document.getElementById('themeIcon');
const themeText=document.getElementById('themeText');
const htmlElement=document.documentElement;

const moonSVG='<svg viewBox="0 0 24 24"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>';
const sunSVG='<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="5"/><path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';

function applyTheme(theme){
  if(theme==='dark'){
    htmlElement.setAttribute('data-theme','dark');
    themeIcon.innerHTML=sunSVG;
    themeText.textContent='Mode Terang';
  }else{
    htmlElement.removeAttribute('data-theme');
    themeIcon.innerHTML=moonSVG;
    themeText.textContent='Mode Gelap';
  }
}

try{
  applyTheme(localStorage.getItem('driver-menu-theme')||'light');
}catch(e){
  applyTheme('light');
}

themeToggle?.addEventListener('click',()=>{
  const t=htmlElement.getAttribute('data-theme')==='dark'?'light':'dark';
  applyTheme(t);
  try{
    localStorage.setItem('driver-menu-theme',t);
  }catch(e){}
});


// ============================================
// KONEKSI NAMA DAN SERVER MENU
// ============================================

const connectionModal=document.getElementById('connectionModal');
const connectionForm=document.getElementById('connectionForm');
const inputUserName=document.getElementById('inputUserName');
const formError=document.getElementById('formError');
const activeUserDisplay=document.getElementById('activeUserDisplay');
const openUserModalBtn=document.getElementById('openUserModalBtn');

const BACKGROUND_SERVER_KEY='serverMenu';
const STORAGE_USER_KEY='layanan_driver_user_name';
const STORAGE_SERVER_KEY='layanan_driver_server_name';
const STORAGE_SHARED_DATA_KEY='layanan_driver_shared_payload';

function syncBackgroundConnection(userName){

  if(activeUserDisplay)activeUserDisplay.textContent=userName;

  try{
    const payload={
      serverKey:BACKGROUND_SERVER_KEY,
      userName,
      connectedAt:new Date().toISOString(),
      source:'menu_utama'
    };

    localStorage.setItem(STORAGE_USER_KEY,userName);
    localStorage.setItem(STORAGE_SERVER_KEY,BACKGROUND_SERVER_KEY);
    localStorage.setItem(STORAGE_SHARED_DATA_KEY,JSON.stringify(payload));
    localStorage.setItem(`server_data_${BACKGROUND_SERVER_KEY}`,JSON.stringify(payload));

  }catch(e){}

  document.querySelectorAll('.menu-item').forEach(link=>{
    const raw=link.getAttribute('href');

    if(raw&&raw!=='#'&&!raw.startsWith('http')&&!raw.startsWith('mailto:')){
      const base=raw.split('?')[0];
      const q=new URLSearchParams({
        server:BACKGROUND_SERVER_KEY,
        user:userName
      });

      link.setAttribute('href',`${base}?${q}`);
    }
  });
}

function initConnectionCheck(){

  const params=new URLSearchParams(location.search);
  let name=params.get('user')||'';

  try{
    if(!name)name=localStorage.getItem(STORAGE_USER_KEY)||'';
  }catch(e){}

  if(!name){
    connectionModal?.classList.add('active');
  }else{
    if(inputUserName)inputUserName.value=name;
    syncBackgroundConnection(name);
  }
}

connectionForm?.addEventListener('submit',e=>{
  e.preventDefault();

  const v=inputUserName.value.trim();

  if(!v){
    formError.style.display='block';
    return;
  }

  formError.style.display='none';
  syncBackgroundConnection(v);
  connectionModal.classList.remove('active');
});

openUserModalBtn?.addEventListener('click',()=>{
  formError.style.display='none';
  connectionModal.classList.add('active');
});

initConnectionCheck();


// ============================================
// PEMUTAR MUSIK + HISTORY VIA API
// ============================================

const $=id=>document.getElementById(id);

const audio=$('bgAudioPlayer');
const video=$('bgVideoPlayer');
const popup=$('musicPopup');
const toggle=$('musicToggleBtn');
const close=$('musicCloseBtn');

const titleEl=$('musicTitleDisplay');
const seek=$('musicSeekBar');
const currentEl=$('musicCurrentTime');
const totalEl=$('musicTotalDuration');
const playBtn=$('musicPlayPauseBtn');

const volumeBar=$('musicVolumeBar');
const volumeText=$('musicVolumePercent');
const hint=$('musicStatusHint');
const urlInput=$('musicUrlInput');
const loadBtn=$('musicLoadBtn');

const historyToggle=$('musicHistoryToggle');
const historyPanel=$('musicHistoryPanel');
const historyList=$('musicHistoryList');
const historyCount=$('musicHistoryCount');

const ytContainer=$('youtubePlayerContainer');
const topIcon=$('musicTopIconImg');
const cover=$('musicPopupCover');

const MUSIC_ICON_URL='https://raw.githubusercontent.com/webdrivershopeefood/Web-Driver-ShopeeFood/refs/heads/main/PiringMusic.png';

// ============================================
// PLAYLIST
// ============================================

const PLAYLIST=[
  {
    title:'GTA',
    src:'https://raw.githubusercontent.com/webdrivershopeefood/Web-Driver-ShopeeFood/refs/heads/main/GtaSan_023348379.mp3'
  },
  {
    title:'Nama Lagu 2',
    src:'lagu2.mp3'
  }
];

const API=window.APP_CONFIG?.API_BASE_URL||'';
const CLIENT_TOKEN_KEY='layanan_driver_api_token_v1';

let clientToken='';
let playlistIndex=0;
let activeType='audio';
let ytPlayer=null;
let ytReady=false;
let ytTimer=null;
let fadeTimer=null;
let targetVolume=.5;
let isSeeking=false;
let currentItem=null;
let historyItems=[];
let isFadingOut=false;
let pendingYouTube=null;
let firstPlaybackAttempted=false;

const FADE_MS=2500;

const $fmt=n=>{
  if(!Number.isFinite(n)||n<0)return'00:00';

  return`${String(Math.floor(n/60)).padStart(2,'0')}:${String(Math.floor(n%60)).padStart(2,'0')}`;
};

const showHint=t=>{
  if(hint)hint.textContent=t;
};

const clamp=(v,min,max)=>Math.min(max,Math.max(min,v));


// ============================================
// DETEKSI LINK
// ============================================

function getYouTubeId(url){

  try{
    const u=new URL(url);

    if(u.hostname.includes('youtu.be')){
      return u.pathname.slice(1).split('/')[0];
    }

    if(u.hostname.includes('youtube.com')){

      if(u.searchParams.get('v')){
        return u.searchParams.get('v');
      }

      const m=u.pathname.match(/\/(?:embed|shorts|live)\/([^/?]+)/);

      return m?.[1]||'';
    }

  }catch(e){}

  return'';
}

function isDirectMedia(url){
  return /\.(mp3|m4a|aac|wav|ogg|oga|opus|flac|mp4|webm|ogv|mov|m4v)(?:$|[?#])/i.test(url);
}

function getTitle(url){

  try{
    const u=new URL(url);

    const f=decodeURIComponent(u.pathname.split('/').pop()||'Musik dari tautan');

    return f.replace(/\.(mp3|m4a|aac|wav|ogg|oga|opus|flac|mp4|webm|ogv|mov|m4v)$/i,'')
      .replace(/[-_]+/g,' ')
      .trim()||u.hostname;

  }catch(e){
    return'Link musik';
  }
}


// ============================================
// YOUTUBE TITLE
// ============================================

async function getYouTubeTitle(url){

  try{
    const endpoint=`https://www.youtube.com/oembed?url=${encodeURIComponent(url)}&format=json`;

    const response=await fetch(endpoint);

    if(!response.ok)throw Error('oEmbed tidak tersedia');

    const data=await response.json();

    if(data.title)return data.title;

  }catch(e){}

  return'';
}

function updateCurrentYouTubeTitle(){

  if(!ytPlayer||!ytReady||activeType!=='youtube'||!currentItem)return;

  try{
    const data=ytPlayer.getVideoData();
    const actualTitle=data?.title?.trim();

    if(actualTitle){
      currentItem.title=actualTitle;
      titleEl.textContent=actualTitle;
    }

  }catch(e){}
}


// ============================================
// VOLUME DAN FADE
// ============================================

function clearFade(){

  if(fadeTimer){
    clearInterval(fadeTimer);
    fadeTimer=null;
  }
}

function stopYTTimer(){

  if(ytTimer){
    clearInterval(ytTimer);
    ytTimer=null;
  }
}

function setNativeVolume(v){

  if(activeType==='video'){
    video.volume=v;
  }else{
    audio.volume=v;
  }
}

function setAllMuted(){

  audio.pause();
  video.pause();

  if(ytPlayer&&ytReady){
    try{
      ytPlayer.pauseVideo();
    }catch(e){}
  }

  stopYTTimer();
  clearFade();
}

function setPlayingUI(playing){

  if(playBtn)playBtn.textContent=playing?'⏸':'▶';

  toggle?.classList.toggle('playing',playing);
}

function fadeTo(target,done){

  clearFade();

  const start=activeType==='youtube'
    ?(ytPlayer?.getVolume?.()/100||0)
    :(activeType==='video'?video.volume:audio.volume);

  const steps=30;
  let n=0;

  fadeTimer=setInterval(()=>{

    n++;

    const v=start+(target-start)*(n/steps);

    if(activeType==='youtube'&&ytPlayer&&ytReady){
      ytPlayer.setVolume(Math.round(v*100));
    }else{
      setNativeVolume(clamp(v,0,1));
    }

    if(n>=steps){

      clearFade();

      if(activeType==='youtube'&&ytPlayer&&ytReady){
        ytPlayer.setVolume(Math.round(target*100));
      }else{
        setNativeVolume(target);
      }

      done?.();
    }

  },FADE_MS/steps);
}

function fadeIn(){

  isFadingOut=false;

  fadeTo(targetVolume,()=>{});
}

function fadeOutThenNext(){

  if(isFadingOut)return;

  isFadingOut=true;

  fadeTo(0,()=>{

    if(currentItem?.kind==='default'){
      nextDefault();
    }else{
      setPlayingUI(false);
    }

  });
}


// ============================================
// TIMELINE DAN DURASI
// ============================================

function updateNativeTimeline(media){

  const d=media.duration;

  if(!Number.isFinite(d)||d<=0)return;

  if(seek){
    seek.min=0;
    seek.max=d;

    if(!isSeeking){
      seek.value=media.currentTime;
    }
  }

  if(!isSeeking&&currentEl){
    currentEl.textContent=$fmt(media.currentTime);
  }

  if(totalEl){
    totalEl.textContent=$fmt(d);
  }
}

function resetTimeline(){

  if(seek){
    seek.min=0;
    seek.max=100;
    seek.value=0;
  }

  if(currentEl)currentEl.textContent='00:00';
  if(totalEl)totalEl.textContent='00:00';
}

function showTrack(item){

  currentItem=item;

  if(titleEl)titleEl.textContent=item.title||'Musik';

  if(cover)cover.src=MUSIC_ICON_URL;

  resetTimeline();
}


// ============================================
// PEMUTAR AUDIO DAN VIDEO
// ============================================

function playNative(item){

  setAllMuted();

  activeType=item.kind==='video'?'video':'audio';

  const media=activeType==='video'?video:audio;

  showTrack(item);

  media.src=item.url||item.src;
  media.preload='auto';
  media.volume=0;

  media.onloadedmetadata=()=>{
    updateNativeTimeline(media);
  };

  media.ontimeupdate=()=>{
    updateNativeTimeline(media);
  };

  media.onended=()=>{

    if(item.kind==='default'){
      nextDefault();
    }else{
      setPlayingUI(false);
      fadeTo(0);
    }

  };

  media.onerror=()=>{

    showHint('Link yang anda masukkan mungkin salah atau musik tidak ditemukan.');

    setPlayingUI(false);

  };

  media.load();

  media.play()
    .then(()=>{

      setPlayingUI(true);

      fadeIn();

      showHint('Sedang diputar');

    })
    .catch(()=>{

      setPlayingUI(false);

      showHint('Tekan tombol putar untuk memulai musik');

    });
}


// ============================================
// YOUTUBE PLAYER
// ============================================

function playYouTube(item){

  setAllMuted();

  activeType='youtube';

  showTrack(item);

  if(!ytReady){

    pendingYouTube=item;

    showHint('Menyiapkan pemutar YouTube…');

    return;
  }

  const id=getYouTubeId(item.url);

  if(!id){

    showHint('Link YouTube tidak valid.');

    return;
  }

  ytPlayer.loadVideoById(id);

  ytPlayer.setVolume(0);

  setPlayingUI(true);

  startYTTimer();

  const wait=setInterval(()=>{

    if(ytPlayer&&ytReady&&ytPlayer.getPlayerState()===1){

      clearInterval(wait);

      updateCurrentYouTubeTitle();

      fadeIn();

      showHint('Sedang diputar di YouTube');

    }

  },250);

  setTimeout(()=>clearInterval(wait),10000);
}

window.onYouTubeIframeAPIReady=function(){

  ytPlayer=new YT.Player('youtubePlayerContainer',{

    height:'1',
    width:'1',

    videoId:'',

    playerVars:{
      playsinline:1,
      controls:0,
      rel:0
    },

    events:{

      onReady:()=>{

        ytReady=true;

        if(pendingYouTube){

          const p=pendingYouTube;

          pendingYouTube=null;

          playYouTube(p);
        }

      },

      onStateChange:e=>{

        if(e.data===YT.PlayerState.PLAYING){

          setPlayingUI(true);

          updateCurrentYouTubeTitle();

          if(!fadeTimer&&ytPlayer.getVolume()===0){
            fadeIn();
          }

        }else if(e.data===YT.PlayerState.PAUSED){

          setPlayingUI(false);

        }else if(e.data===YT.PlayerState.ENDED){

          if(currentItem?.kind==='default'){
            nextDefault();
          }else{
            setPlayingUI(false);
          }

        }

      },

      onError:()=>{

        showHint('Link YouTube gagal diputar.');

        setPlayingUI(false);

      }

    }

  });

};


// ============================================
// YOUTUBE TIMELINE
// ============================================

function startYTTimer(){

  stopYTTimer();

  ytTimer=setInterval(()=>{

    if(!ytPlayer||!ytReady||activeType!=='youtube')return;

    const d=ytPlayer.getDuration();
    const t=ytPlayer.getCurrentTime();

    if(d>0){

      if(totalEl){
        totalEl.textContent=$fmt(d);
      }

      if(!isSeeking){

        if(seek){
          seek.max=d;
          seek.value=t;
        }

        if(currentEl){
          currentEl.textContent=$fmt(t);
        }

      }

    }

  },400);
}


// ============================================
// PLAYLIST
// ============================================

function playItem(item){

  if(item.type==='youtube'||getYouTubeId(item.url||item.src)){

    item.kind=item.kind||'custom';
    item.url=item.url||item.src;

    playYouTube(item);

  }else{

    item.kind=item.kind||'custom';
    item.url=item.url||item.src;

    playNative(item);

  }

}

function loadDefault(i,autoplay=true){

  if(!PLAYLIST.length)return;

  playlistIndex=(i+PLAYLIST.length)%PLAYLIST.length;

  const t=PLAYLIST[playlistIndex];

  const item={
    kind:'default',
    type:'direct',
    title:t.title,
    url:t.src
  };

  if(autoplay){

    playItem(item);

    return;
  }

  setAllMuted();

  activeType='audio';

  showTrack(item);

  audio.src=t.src;
  audio.preload='auto';
  audio.volume=0;

  audio.onloadedmetadata=()=>{
    updateNativeTimeline(audio);
    showHint('Lagu siap diputar');
  };

  audio.ontimeupdate=()=>{
    updateNativeTimeline(audio);
  };

  audio.onended=()=>{
    nextDefault();
  };

  audio.onerror=()=>{
    showHint('Lagu tidak ditemukan atau gagal dimuat.');
    setPlayingUI(false);
  };

  audio.load();

}


// ============================================
// AUTOPLAY DAN FALLBACK INTERAKSI
// ============================================

function startFirstPlayback(){

  if(firstPlaybackAttempted)return;

  if(!currentItem||currentItem.kind!=='default')return;

  if(activeType!=='audio')return;

  firstPlaybackAttempted=true;

  audio.volume=0;

  audio.play()
    .then(()=>{

      setPlayingUI(true);

      fadeIn();

      showHint('Sedang diputar');

      document.removeEventListener('pointerdown',startFirstPlayback);

    })
    .catch(()=>{

      firstPlaybackAttempted=false;

      showHint('Sentuh layar atau tekan tombol putar untuk memulai musik.');

    });

}

// Coba autoplay ketika halaman dimuat.
function attemptAutoplay(){

  if(!audio||!currentItem)return;

  audio.volume=0;

  audio.play()
    .then(()=>{

      firstPlaybackAttempted=true;

      setPlayingUI(true);

      fadeIn();

      showHint('Sedang diputar');

    })
    .catch(()=>{

      showHint('Musik siap. Sentuh layar untuk memulai.');

    });

}

document.addEventListener('pointerdown',startFirstPlayback);


// ============================================
// BACKEND TOKEN
// ============================================

async function ensureClientToken(){

  if(!API)return'';

  try{

    clientToken=localStorage.getItem(CLIENT_TOKEN_KEY)||'';

    if(clientToken)return clientToken;

    const r=await fetch(`${API}/api/session`,{
      method:'POST'
    });

    if(!r.ok)throw Error('session');

    const d=await r.json();

    clientToken=d.token;

    localStorage.setItem(CLIENT_TOKEN_KEY,clientToken);

    return clientToken;

  }catch(e){

    showHint('Server history belum tersambung. Musik tetap bisa diputar.');

    return'';
  }

}

async function apiRequest(path,options={}){

  if(!API){
    throw Error('API_BASE_URL belum diatur di config.js');
  }

  const token=clientToken||await ensureClientToken();

  const r=await fetch(`${API}${path}`,{

    ...options,

    headers:{
      'Content-Type':'application/json',
      'X-Client-Token':token,
      ...options.headers
    }

  });

  if(!r.ok){

    let msg='Permintaan server gagal';

    try{
      msg=(await r.json()).detail||msg;
    }catch(e){}

    throw Error(msg);
  }

  return r.status===204?null:r.json();

}


// ============================================
// HISTORY
// ============================================

async function saveHistory(url,title,type){

  try{

    await apiRequest('/api/history',{

      method:'POST',

      body:JSON.stringify({
        url,
        title,
        type
      })

    });

    await loadHistory();

  }catch(e){

    showHint('Musik diputar, tetapi history belum tersimpan: '+e.message);

  }

}

async function loadHistory(){

  if(!API){

    historyList.innerHTML='<div class="music-history-empty">Server history belum dikonfigurasi.</div>';

    return;
  }

  try{

    const data=await apiRequest('/api/history');

    historyItems=data.items||[];

    renderHistory();

  }catch(e){

    historyList.innerHTML='<div class="music-history-empty">History belum dapat dimuat.</div>';

  }

}

function renderHistory(){

  historyCount.textContent=historyItems.length;

  historyList.innerHTML='';

  if(!historyItems.length){

    historyList.innerHTML='<div class="music-history-empty">Belum ada riwayat link.</div>';

    return;
  }

  historyItems.forEach(item=>{

    const row=document.createElement('div');

    row.className='music-history-item';

    const play=document.createElement('button');

    play.type='button';

    play.className='music-history-play';

    play.textContent=item.title||getTitle(item.url);

    play.title=item.url;

    play.addEventListener('click',()=>{

      const it={
        kind:'custom',
        type:item.type,
        url:item.url,
        title:item.title
      };

      playItem(it);

      urlInput.value=item.url;

    });

    const del=document.createElement('button');

    del.type='button';

    del.className='music-history-delete';

    del.textContent='×';

    del.setAttribute('aria-label','Hapus riwayat');

    del.addEventListener('click',async()=>{

      del.disabled=true;

      try{

        await apiRequest(`/api/history/${item.id}`,{
          method:'DELETE'
        });

        await loadHistory();

      }catch(e){

        del.disabled=false;

        showHint('Gagal menghapus history: '+e.message);

      }

    });

    row.append(play,del);

    historyList.append(row);

  });

}


// ============================================
// PUTAR LINK CUSTOM
// ============================================

async function loadCustomUrl(){

  const url=urlInput.value.trim();

  if(!url)return;

  const yt=getYouTubeId(url);

  if(!yt&&!isDirectMedia(url)){

    showHint('Link yang anda masukkan mungkin salah atau musik tidak ditemukan.');

    return;
  }

  const type=yt
    ?'youtube'
    :(/\.(mp4|webm|ogv|mov|m4v)(?:$|[?#])/i.test(url)?'video':'audio');

  loadBtn.disabled=true;

  loadBtn.textContent='Memuat…';

  try{

    let title=yt?'YouTube':getTitle(url);

    if(yt){

      const actualTitle=await getYouTubeTitle(url);

      if(actualTitle){
        title=actualTitle;
      }else{
        title='YouTube: '+yt;
      }

    }

    const item={
      kind:'custom',
      type,
      url,
      title
    };

    playItem(item);

    await saveHistory(url,title,type);

  }finally{

    loadBtn.disabled=false;

    loadBtn.textContent='Putar Link';

  }

}

loadBtn?.addEventListener('click',loadCustomUrl);

urlInput?.addEventListener('keydown',e=>{
  if(e.key==='Enter')loadCustomUrl();
});

historyToggle?.addEventListener('click',()=>{

  const open=historyPanel.hidden;

  historyPanel.hidden=!open;

  historyToggle.setAttribute('aria-expanded',String(open));

  if(open)loadHistory();

});


// ============================================
// POPUP CONTROLS
// ============================================

toggle?.addEventListener('click',e=>{

  e.stopPropagation();

  popup.classList.toggle('active');

});

close?.addEventListener('click',()=>{
  popup.classList.remove('active');
});

document.addEventListener('click',e=>{

  if(popup&&!popup.contains(e.target)&&!toggle?.contains(e.target)){
    popup.classList.remove('active');
  }

});


// ============================================
// PLAY / PAUSE
// ============================================

playBtn?.addEventListener('click',()=>{

  if(activeType==='youtube'&&ytPlayer&&ytReady){

    if(ytPlayer.getPlayerState()===1){

      clearFade();

      ytPlayer.pauseVideo();

    }else{

      ytPlayer.playVideo();

      fadeIn();

    }

    return;
  }

  const media=activeType==='video'?video:audio;

  if(media.paused){

    media.volume=0;

    media.play()
      .then(()=>{

        setPlayingUI(true);

        fadeIn();

        showHint('Sedang diputar');

      })
      .catch(()=>{
        showHint('Tidak dapat memutar media ini');
      });

  }else{

    clearFade();

    media.pause();

    setPlayingUI(false);

  }

});


// ============================================
// NEXT / PREVIOUS
// ============================================

$('musicNextBtn')?.addEventListener('click',()=>{

  if(currentItem?.kind==='default'){

    nextDefault();

  }else{

    setAllMuted();

    setPlayingUI(false);

  }

});

$('musicPrevBtn')?.addEventListener('click',()=>{

  if(currentItem?.kind==='default'){

    prevDefault();

  }else{

    setAllMuted();

    setPlayingUI(false);

  }

});


// ============================================
// SEEK BAR
// ============================================

seek?.addEventListener('input',()=>{

  isSeeking=true;

  currentEl.textContent=$fmt(Number(seek.value));

});

seek?.addEventListener('change',()=>{

  const t=Number(seek.value);

  if(activeType==='youtube'&&ytPlayer&&ytReady){

    ytPlayer.seekTo(t,true);

  }else{

    (activeType==='video'?video:audio).currentTime=t;

  }

  isSeeking=false;

  isFadingOut=false;

});


// ============================================
// VOLUME
// ============================================

try{

  const v=Number(localStorage.getItem('layanan_driver_music_volume'));

  if(Number.isFinite(v)&&v>=0&&v<=100){

    targetVolume=v/100;

    volumeBar.value=v;

    volumeText.textContent=v+'%';

  }

}catch(e){}

volumeBar?.addEventListener('input',()=>{

  targetVolume=Number(volumeBar.value)/100;

  volumeText.textContent=volumeBar.value+'%';

  clearFade();

  if(!isFadingOut){

    if(activeType==='youtube'&&ytPlayer&&ytReady){

      ytPlayer.setVolume(Number(volumeBar.value));

    }else{

      setNativeVolume(targetVolume);

    }

  }

  try{

    localStorage.setItem('layanan_driver_music_volume',volumeBar.value);

  }catch(e){}

});


// ============================================
// DRAG POPUP - MOUSE + TOUCH
// ============================================

const dragHeader=popup?.querySelector('.music-popup-header');

let dragging=false;
let dx=0;
let dy=0;

function dragStart(x,y){

  const r=popup.getBoundingClientRect();

  dragging=true;

  dx=x-r.left;

  dy=y-r.top;

  popup.style.left=r.left+'px';

  popup.style.top=r.top+'px';

  popup.style.right='auto';

  popup.classList.add('dragging');

}

function dragMove(x,y){

  if(!dragging)return;

  popup.style.left=clamp(x-dx,0,innerWidth-popup.offsetWidth)+'px';

  popup.style.top=clamp(y-dy,0,innerHeight-popup.offsetHeight)+'px';

}

function dragEnd(){

  dragging=false;

  popup.classList.remove('dragging');

}

dragHeader?.addEventListener('mousedown',e=>{

  if(e.target.closest('button'))return;

  dragStart(e.clientX,e.clientY);

});

document.addEventListener('mousemove',e=>{
  dragMove(e.clientX,e.clientY);
});

document.addEventListener('mouseup',dragEnd);

dragHeader?.addEventListener('touchstart',e=>{

  if(e.target.closest('button'))return;

  const t=e.touches[0];

  dragStart(t.clientX,t.clientY);

},{passive:true});

document.addEventListener('touchmove',e=>{

  if(!dragging)return;

  const t=e.touches[0];

  dragMove(t.clientX,t.clientY);

  e.preventDefault();

},{passive:false});

document.addEventListener('touchend',dragEnd);


// ============================================
// INISIALISASI
// ============================================

if(topIcon)topIcon.src=MUSIC_ICON_URL;

if(cover)cover.src=MUSIC_ICON_URL;

// Siapkan lagu pertama beserta timeline dan event selesai.
loadDefault(0,false);

// Coba autoplay ketika halaman dibuka.
attemptAutoplay();

// Siapkan history API.
ensureClientToken().then(()=>{
  loadHistory();
});
