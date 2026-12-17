/* 工作台左上角的 LINE QR code（img/line-qr.svg）由這支程式用網址直接產生，向量圖放多大都清楚。
   用法（在 tools 資料夾）：node kit/qr.js 會重寫 img/line-qr.svg；換網址就改下面的 LINE_URL 再跑一次。
   為什麼自己寫：原本的 calc/qr.png 是 LINE 後台下載的點狀圖（中間有 LINE 字樣），縮到 40px 顯得粗糙；
   這裡沒有 npm 套件可用，所以把 QR 的編碼（位元組模式、版本 1 至 6）寫在這支程式裡。
   tests/qr.test.js 會把 SVG 讀回格子再解碼，確認內容就是 LINE_URL。
   2026-12-06：以這支程式的解碼器（加上 Reed-Solomon 糾錯）讀 LINE 原圖，讀出 https://lin.ee/lt2001W；
   與 YT 給的 https://lin.ee/tozJQav 都轉到同一個官方帳號 @470bckdv，只差 LINE 統計的來源標記。 */
const LINE_URL = 'https://lin.ee/tozJQav';
// 最小 QR 編碼器（位元組模式，版本 1 至 6，等級 L/M/Q/H）與無糾錯解碼器（用來核對）
const EXP=new Array(512),LOG=new Array(256);{let x=1;for(let i=0;i<255;i++){EXP[i]=x;LOG[x]=i;x<<=1;if(x&256)x^=0x11d;}for(let i=255;i<512;i++)EXP[i]=EXP[i-255];}
const mul=(a,b)=>a&&b?EXP[LOG[a]+LOG[b]]:0;
function rsGen(n){let g=[1];for(let i=0;i<n;i++){const ng=new Array(g.length+1).fill(0);g.forEach((c,j)=>{ng[j]^=c;ng[j+1]^=mul(c,EXP[i]);});g=ng;}return g;}
function rsEc(data,n){const g=rsGen(n),r=data.concat(new Array(n).fill(0));for(let i=0;i<data.length;i++){const c=r[i];if(c)for(let j=0;j<g.length;j++)r[i+j]^=mul(g[j],c);}return r.slice(data.length);}
// [每塊 EC 數, [[塊數, 每塊資料數], ...]]
const T={L:[[7,[[1,19]]],[10,[[1,34]]],[15,[[1,55]]],[20,[[1,80]]],[26,[[1,108]]],[18,[[2,68]]]],
 M:[[10,[[1,16]]],[16,[[1,28]]],[26,[[1,44]]],[18,[[2,32]]],[24,[[2,43]]],[16,[[4,27]]]],
 Q:[[13,[[1,13]]],[22,[[1,22]]],[18,[[2,17]]],[26,[[2,24]]],[18,[[2,15],[2,16]]],[24,[[4,19]]]],
 H:[[17,[[1,9]]],[28,[[1,16]]],[22,[[2,13]]],[16,[[4,9]]],[22,[[2,11],[2,12]]],[28,[[4,15]]]]};
const ECB={L:1,M:0,Q:3,H:2};
const ALIGN=[null,[],[6,18],[6,22],[6,26],[6,30],[6,34]];
const MASK=[(r,c)=>(r+c)%2==0,(r)=>r%2==0,(r,c)=>c%3==0,(r,c)=>(r+c)%3==0,(r,c)=>(Math.floor(r/2)+Math.floor(c/3))%2==0,(r,c)=>r*c%2+r*c%3==0,(r,c)=>(r*c%2+r*c%3)%2==0,(r,c)=>((r+c)%2+r*c%3)%2==0];
function fmtBits(ec,mask){let d=(ECB[ec]<<3)|mask,v=d<<10;for(let i=14;i>=10;i--)if(v>>i&1)v^=0x537<<(i-10);return ((d<<10)|v)^0x5412;}
function base(ver){const n=17+4*ver,m=[],f=[];for(let i=0;i<n;i++){m.push(new Array(n).fill(0));f.push(new Array(n).fill(false));}
 const set=(r,c,v)=>{m[r][c]=v?1:0;f[r][c]=true;};
 [[0,0],[0,n-7],[n-7,0]].forEach(([R,C])=>{for(let r=-1;r<=7;r++)for(let c=-1;c<=7;c++){const rr=R+r,cc=C+c;if(rr<0||cc<0||rr>=n||cc>=n)continue;
  set(rr,cc,r>=0&&r<=6&&c>=0&&c<=6&&(r==0||r==6||c==0||c==6||(r>=2&&r<=4&&c>=2&&c<=4)));}});
 for(let i=8;i<n-8;i++){set(6,i,i%2==0);set(i,6,i%2==0);}
 const A=ALIGN[ver];A.forEach(r=>A.forEach(c=>{if(f[r][c])return;for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++)set(r+i,c+j,Math.max(Math.abs(i),Math.abs(j))!=1);}));
 set(n-8,8,1);// 暗模組
 for(let i=0;i<9;i++){f[8][i]=true;f[i][8]=true;}for(let i=0;i<8;i++){f[8][n-1-i]=true;f[n-1-i][8]=true;}
 return {n,m,f};}
function placeFmt(m,n,ec,mask){const b=fmtBits(ec,mask),bit=i=>(b>>i)&1;
 for(let i=0;i<=5;i++)m[8][i]=bit(14-i);m[8][7]=bit(8);m[8][8]=bit(7);m[7][8]=bit(6);for(let i=9;i<15;i++)m[14-i][8]=bit(14-i);
 for(let i=0;i<8;i++)m[n-1-i][8]=bit(14-i);for(let i=8;i<15;i++)m[8][n-15+i]=bit(14-i);}
function order(n,f){const out=[];let up=true;for(let c=n-1;c>0;c-=2){if(c==6)c=5;for(let k=0;k<n;k++){const r=up?n-1-k:k;for(const cc of [c,c-1])if(!f[r][cc])out.push([r,cc]);}up=!up;}return out;}
function penalty(m,n){let p=0;
 for(let pass=0;pass<2;pass++)for(let i=0;i<n;i++){let run=1;for(let j=1;j<=n;j++){const a=pass?m[j-1]?.[i]:m[i][j-1],b=j<n?(pass?m[j][i]:m[i][j]):-1;if(a===b)run++;else{if(run>=5)p+=run-2;run=1;}}}
 for(let i=0;i<n-1;i++)for(let j=0;j<n-1;j++){const v=m[i][j];if(v==m[i+1][j]&&v==m[i][j+1]&&v==m[i+1][j+1])p+=3;}
 const P1=[1,0,1,1,1,0,1,0,0,0,0],P2=[0,0,0,0,1,0,1,1,1,0,1];
 for(let i=0;i<n;i++)for(let j=0;j<=n-11;j++)for(const P of [P1,P2]){if(P.every((v,k)=>m[i][j+k]==v))p+=40;if(P.every((v,k)=>m[j+k][i]==v))p+=40;}
 let d=0;m.forEach(r=>r.forEach(v=>d+=v));p+=Math.floor(Math.abs(d*20/(n*n)-10))*10;return p;}
function encode(text,ec,force){const bytes=[...Buffer.from(text,'utf8')];
 for(let ver=1;ver<=6;ver++){const [ecn,groups]=T[ec][ver-1];const dataCw=groups.reduce((s,[k,d])=>s+k*d,0);
  if(4+8+8*bytes.length>dataCw*8)continue;
  const bits=[];const put=(v,l)=>{for(let i=l-1;i>=0;i--)bits.push((v>>i)&1);};
  put(4,4);put(bytes.length,8);bytes.forEach(b=>put(b,8));for(let i=0;i<4&&bits.length<dataCw*8;i++)bits.push(0);while(bits.length%8)bits.push(0);
  const cw=[];for(let i=0;i<bits.length;i+=8)cw.push(parseInt(bits.slice(i,i+8).join(''),2));for(let i=0;cw.length<dataCw;i++)cw.push(i%2?17:236);
  const blocks=[];let p=0;groups.forEach(([k,d])=>{for(let i=0;i<k;i++){blocks.push(cw.slice(p,p+d));p+=d;}});
  const ecs=blocks.map(b=>rsEc(b,ecn));const fin=[];const mx=Math.max(...blocks.map(b=>b.length));
  for(let i=0;i<mx;i++)blocks.forEach(b=>{if(i<b.length)fin.push(b[i]);});for(let i=0;i<ecn;i++)ecs.forEach(e=>fin.push(e[i]));
  const {n,m,f}=base(ver);const ord=order(n,f);const fb=[];fin.forEach(c=>put2(c));function put2(c){for(let i=7;i>=0;i--)fb.push((c>>i)&1);}
  let best=null;for(let mk=0;mk<8;mk++){if(force!=null&&mk!==force)continue;const mm=m.map(r=>r.slice());ord.forEach(([r,c],i)=>{mm[r][c]=(fb[i]||0)^(MASK[mk](r,c)?1:0);});placeFmt(mm,n,ec,mk);
   const s=penalty(mm,n);if(!best||s<best.s)best={s,m:mm,mask:mk};}
  return {ver,n,mask:best.mask,m:best.m};}
 throw new Error('太長');}
// 解碼（不做糾錯）：讀格式、去遮罩、依塊交錯還原資料碼字，回傳 {ec,mask,ver,text,ecOk}
function decode(m){const n=m.length,ver=(n-17)/4;let fb=0;
 const pos=[[8,0],[8,1],[8,2],[8,3],[8,4],[8,5],[8,7],[8,8],[7,8],[5,8],[4,8],[3,8],[2,8],[1,8],[0,8]];pos.forEach(([r,c])=>fb=(fb<<1)|m[r][c]);
 let best=null;for(const ec of 'LMQH')for(let mk=0;mk<8;mk++){const x=fmtBits(ec,mk)^fb;let d=0;for(let i=0;i<15;i++)d+=(x>>i)&1;if(!best||d<best.d)best={ec,mk,d};}
 const {ec,mk}=best;const {f}=base(ver);const ord=order(n,f);const bits=ord.map(([r,c])=>m[r][c]^(MASK[mk](r,c)?1:0));
 const raw=[];for(let i=0;i+8<=bits.length;i+=8)raw.push(parseInt(bits.slice(i,i+8).join(''),2));
 const [ecn,groups]=T[ec][ver-1];const sizes=[];groups.forEach(([k,d])=>{for(let i=0;i<k;i++)sizes.push(d);});
 const blocks=sizes.map(()=>[]);let p=0;const mx=Math.max(...sizes);for(let i=0;i<mx;i++)sizes.forEach((s,b)=>{if(i<s)blocks[b].push(raw[p++]);});
 const ecb=sizes.map(()=>[]);for(let i=0;i<ecn;i++)sizes.forEach((s,b)=>ecb[b].push(raw[p++]));
 const ecOk=blocks.every((b,i)=>JSON.stringify(rsEc(b,ecn))===JSON.stringify(ecb[i]));
 const data=[].concat(...blocks);let s='';data.forEach(c=>{for(let i=7;i>=0;i--)s+=(c>>i)&1;});
 const mode=parseInt(s.slice(0,4),2),len=parseInt(s.slice(4,12),2);const out=[];for(let i=0;i<len;i++)out.push(parseInt(s.slice(12+i*8,20+i*8),2));
 return {ec,mask:mk,fmtDist:best.d,ver,mode,len,text:Buffer.from(out).toString('utf8'),ecOk};}

/* SVG：留白 2 格，三個定位角畫成圓角框，其餘模組填滿整格，全部用品牌 Navy。
   2026-12-17 YT 覺得定位角中心的 Teal 怪：中心改 Navy（淺色中心掃描器認不出定位角，不可用淺灰）；
   模組原本是 0.92 格的圓角小點，看起來顆粒粗，改成 1.02 格方塊互相疊一點，連成一片不留細縫。 */
const NAVY = '#152831', QUIET = 2;
function qrSvg(text, ec){
  const q = encode(text, ec), n = q.n, W = n + QUIET * 2, out = [];
  const inFinder = (r, c) => (r < 7 && c < 7) || (r < 7 && c >= n - 7) || (r >= n - 7 && c < 7);
  for(let r = 0; r < n; r++) for(let c = 0; c < n; c++) if(q.m[r][c] && !inFinder(r, c))
    out.push(`<rect x="${c + QUIET}" y="${r + QUIET}" width="1.02" height="1.02"/>`);
  const eye = (r, c) => { const x = c + QUIET, y = r + QUIET;
    return `<path fill="${NAVY}" fill-rule="evenodd" d="M${x+2} ${y}h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2h-3a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2zM${x+2.2} ${y+1}h2.6a1.2 1.2 0 0 1 1.2 1.2v2.6a1.2 1.2 0 0 1-1.2 1.2h-2.6a1.2 1.2 0 0 1-1.2-1.2v-2.6a1.2 1.2 0 0 1 1.2-1.2z"/>`
      + `<rect fill="${NAVY}" x="${x+2}" y="${y+2}" width="3" height="3" rx=".9"/>`; };
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${W}" data-url="${text}" data-ver="${q.ver}" data-ec="${ec}" data-quiet="${QUIET}">`
    + `<rect width="${W}" height="${W}" fill="#fff"/>`
    + eye(0, 0) + eye(0, n - 7) + eye(n - 7, 0)
    + `<g fill="${NAVY}" shape-rendering="crispEdges">${out.join('')}</g></svg>\n`;
}
/* 把 qrSvg 產生的 SVG 讀回 n×n 格子（定位角依標準位置補上），給檢查程式解碼 */
function svgGrid(svg){
  const ver = +svg.match(/data-ver="(\d+)"/)[1], quiet = +svg.match(/data-quiet="(\d+)"/)[1];
  const { n, m, f } = base(ver), g = m.map((row, r) => row.map((v, c) => (r < 9 && c < 9) || (r < 9 && c >= n - 8) || (r >= n - 8 && c < 9) ? v : 0));
  // 格式資訊在定位角旁邊，是資料模組畫出來的，先清掉再從 rect 讀
  for(let i = 0; i < 9; i++){ g[8][i] = 0; g[i][8] = 0; } for(let i = 0; i < 8; i++){ g[8][n-1-i] = 0; g[n-1-i][8] = 0; }
  const body = svg.slice(svg.indexOf('<g '));
  for(const mt of body.matchAll(/<rect x="([\d.]+)" y="([\d.]+)"/g)) g[Math.floor(+mt[2]) - quiet][Math.floor(+mt[1]) - quiet] = 1;
  return g;
}
if(typeof module !== 'undefined') module.exports = { LINE_URL, encode, decode, rsEc, qrSvg, svgGrid };
if(require.main === module){
  const fs = require('fs'), path = require('path');
  const file = path.join(__dirname, '..', 'img', 'line-qr.svg');
  fs.writeFileSync(file, qrSvg(LINE_URL, 'Q'));
  console.log('已寫入 img/line-qr.svg：' + LINE_URL);
}
