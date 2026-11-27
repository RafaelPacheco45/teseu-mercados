const steps=Array.from(document.querySelectorAll('.step')), explain=document.querySelector('#explain'), phone=document.querySelector('#phone');
let selectedPay='Pix';
const labels=[
 ['Escaneie e comece','O QR Code da entrada abre o site da unidade. Não precisa instalar aplicativo nem criar conta. O CPF só entra se o cliente quiser usar os benefícios que o mercado já oferece.'],
 ['Encontre o corredor','Busque pelo nome. Só aparecem produtos que estão no estoque da unidade, e o mapa traça a rota até o corredor certo.'],
 ['Escaneie e monte o carrinho','Leia o código de barras com a câmera ou aproxime o celular de uma etiqueta NFC compatível. O item vai para o carrinho. A versão real depende da integração e da compatibilidade do aparelho e das etiquetas.'],
 ['Pague no próprio site','Escolha Pix, cartão ou carteira digital, como Apple Pay, quando disponível. Se preferir, o caixa convencional continua como opção.'],
 ['Passe pela conferência','No checkout digital, apresente o comprovante na saída. A conferência pode usar etiquetas e sensores compatíveis, conforme o piloto, para comparar itens e compras pagas.']
];
const svgMap='<svg class="map" viewBox="0 0 220 99" role="img" aria-label="Rota da entrada ao corredor 3"><rect x="19" y="15" width="24" height="48" rx="4" fill="#ead5d9"/><rect x="61" y="15" width="24" height="48" rx="4" fill="#ead5d9"/><rect x="105" y="15" width="24" height="48" rx="4" fill="#ead5d9"/><rect x="149" y="15" width="24" height="48" rx="4" fill="#ead5d9"/><path class="map-route" d="M36 81H190V30" fill="none" stroke="#bf172c" stroke-width="5" stroke-linecap="round"/><circle cx="36" cy="81" r="7" fill="#bf172c"/><circle class="map-target" cx="190" cy="30" r="7" fill="#bf172c"/></svg>';
const qr='<svg class="qr" viewBox="0 0 13 13" role="img" aria-label="Ilustração de QR Code fictício"><path fill="#211519" d="M0 0h5v5H0zm8 0h5v5H8zM0 8h5v5H0zm6 1h2v3H6zm3-3h2v2H9zm2 4h2v3h-2zM6 4h1v3H6zm2 7h2v2H8zM3 6h2v1H3z"/><path fill="white" d="M1 1h3v3H1zm8 0h3v3H9zM1 9h3v3H1z"/></svg>';
const catalog=[
 {id:'panetone',name:'Panetone',aisle:3,price:2490,stock:1},
 {id:'cafe',name:'Café em pó',aisle:2,price:1990,stock:4},
 {id:'morango',name:'Morango fresco',aisle:1,price:1290,stock:0}
];
const available=()=>catalog.filter(p=>p.stock>0);
const money=n=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(n/100);
const fold=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
const getAvailable=id=>available().find(p=>p.id===id);
let chosen=null, order=null, paidOrder=null, purchase=null, query='', deliveryStage=0, phoneStage=0;
const row=(name,value)=>'<div class="basket"><strong>'+name+'</strong><span>'+value+'</span></div>';
const itemRow=p=>p?row(p.name+' × 1',money(p.price)):'';
const mapFor=p=>svgMap.replace('corredor 3','corredor '+p.aisle).replace('H190V30','H'+[0,51,102,190][p.aisle]+'V30').replace('cx="190"','cx="'+[0,51,102,190][p.aisle]+'"');
function searchItems(){
 const nodes=phone.querySelector('#product-results');
 if(!nodes)return;
 const matches=available().filter(p=>fold(p.name).includes(fold(query)));
 nodes.innerHTML=matches.length?matches.map(p=>'<button type="button" class="product-result" data-product="'+p.id+'"><strong>'+p.name+'</strong><span>Corredor '+p.aisle+'</span></button>').join(''):'<p>Nenhum produto disponível para essa busca.</p>';
}
function paintProduct(){
 const section=phone.querySelector('#product-map');
 if(!section)return;
 const p=getAvailable(chosen?.id);
 section.innerHTML=p?row(p.name,'Corredor '+p.aisle)+mapFor(p)+'<div class="scan-methods"><button class="btn" data-scan="barcode">Simular código de barras</button><button class="btn scan-nfc" data-scan="nfc">Simular aproximação (NFC)</button></div>':'';
}
function show(i,moveFocus=false){
 phoneStage=i;
 steps.forEach((b,n)=>b.setAttribute('aria-pressed',String(n===i)));
 explain.querySelector('h3').textContent=labels[i][0];explain.querySelector('p').textContent=labels[i][1];
 const next=(n,t)=>'<button class="btn" data-next="'+n+'">'+t+'</button>';
 const basket=getAvailable(chosen?.id);
 const total=basket?row('Total simulado',money(basket.price)):'';
 const screens=[
  '<span class="chip">Entrada</span><h3>Bem-vindo ao mercado</h3>'+qr+'<p>Use o QR Code da loja para começar pelo navegador.</p>'+next(1,'Abrir o guia'),
  '<span class="chip">Busca e mapa</span><h3>O que você procura?</h3><label for="product-query">Buscar no estoque da loja</label><input id="product-query" type="search" placeholder="Ex.: panetone"><div id="product-results" aria-live="polite"></div><div id="product-map"></div>',
  '<span class="chip">Carrinho</span><h3>'+(basket?'Item adicionado':'Carrinho vazio')+'</h3>'+(basket?itemRow(basket)+total+next(3,'Ir para pagamento'):next(1,'Buscar produto')),
  '<span class="chip">Checkout</span><h3>'+(basket?'Como quer pagar?':'Nenhum item no carrinho')+'</h3>'+(basket?total+'<div class="pay-options" role="group" aria-label="Meio de pagamento">'+['Pix','Cartão','Apple Pay'].map(k=>'<button data-pay="'+k+'" aria-pressed="'+(k===selectedPay)+'">'+k+'</button>').join('')+'</div><p id="pay-note">'+selectedPay+' selecionado. Nenhum valor será cobrado.</p><button class="btn" data-confirm>Simular pagamento</button>':next(1,'Buscar produto')),
  '<span class="chip">Conferência</span><h3>'+ (purchase?'Pagamento simulado confirmado':'Exemplo de comprovante')+'</h3>'+itemRow(purchase)+'<p>Na loja, o RFID da saída verifica os itens da compra paga. Após a validação, o cliente segue sem passar pelo caixa.</p>'+next(0,'Recomeçar a jornada')
 ];
 phone.innerHTML=screens[i];
 if(i===1){phone.querySelector('input').value=query;searchItems();paintProduct();}
 if(moveFocus){const h=phone.querySelector('h3');h.tabIndex=-1;h.focus({preventScroll:true});}
}
steps.forEach(b=>b.addEventListener('click',()=>show(Number(b.dataset.step))));
phone.addEventListener('input',e=>{
 if(e.target.id!=='product-query')return;
 query=e.target.value;chosen=null;searchItems();paintProduct();
});
phone.addEventListener('click',e=>{
 const b=e.target.closest('button'); if(!b)return;
 if(b.dataset.product){chosen=getAvailable(b.dataset.product);paintProduct();}
 else if(b.dataset.scan){if(getAvailable(chosen?.id))show(2,true);}
 else if(b.dataset.pay){selectedPay=b.dataset.pay;phone.querySelectorAll('[data-pay]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));phone.querySelector('#pay-note').textContent=selectedPay+' selecionado. Nenhum valor será cobrado.';}
 else if(b.hasAttribute('data-confirm')){
  const p=getAvailable(chosen?.id);
  if(!p){show(1,true);return;}
  purchase=p;p.stock--;chosen=null;show(4,true);
  if(deliveryStage===0||deliveryStage===1)stageDelivery(deliveryStage);
 }else if(b.dataset.next!==undefined){
  const i=Number(b.dataset.next);if(i===0){purchase=null;chosen=null;selectedPay='Pix';query='';}show(i,true);
 }
});
show(0);

const gateCard=document.querySelector('.gate-card'), gateVisual=document.querySelector('#gate-visual'), gateStatus=document.querySelector('#gate-status');
let gateTimer;
gateCard.addEventListener('click',e=>{
 const b=e.target.closest('button[data-gate]');if(!b)return;
 const ok=b.dataset.gate==='pass';
 gateCard.querySelectorAll('[data-gate]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));
 gateVisual.dataset.state=b.dataset.gate;clearTimeout(gateTimer);
 gateCard.classList.remove('play');void gateCard.offsetWidth;gateCard.classList.add('play');
 const finish=()=>{gateStatus.textContent=ok?'Itens correspondem ao comprovante. Saída liberada.':'Divergência identificada. Equipe avisada para conferir.';};
 if(matchMedia('(prefers-reduced-motion: reduce)').matches){finish();}else{gateStatus.textContent='Comparando itens com o comprovante…';gateTimer=setTimeout(finish,1150);}
});
const deliveryButtons=Array.from(document.querySelectorAll('[data-delivery]')), ds=document.querySelector('#delivery-screen');
function stageDelivery(i,focus=false){
 deliveryStage=i;
 const p=getAvailable(order?.id);
 const inStock=available();
 const pages=[
 '<h3>O que tem nesta unidade?</h3><p>O mesmo estoque da loja. Só aparecem itens disponíveis.</p>'+(inStock.length?inStock.map(p=>row(p.name,money(p.price))+'<button class="btn order-product" data-order="'+p.id+'">Adicionar '+p.name.toLowerCase()+'</button>').join(''):'<p>Nenhum item disponível.</p>'),
 '<h3>Pedido no site</h3>'+(p?itemRow(p)+'<p>Na operação real, o cliente informa o endereço, confere a taxa e escolhe o meio de pagamento.</p><button class="btn" data-ship>Simular pagamento e entrega</button>':'<p>Escolha um produto disponível no estoque.</p><button class="btn" data-delivery-next="0">Ver estoque</button>'),
 '<h3>'+ (paidOrder?'A caminho da sua casa':'Como funciona a entrega')+'</h3><p>O mercado separa os itens e um motorista parceiro leva o pedido.</p><div class="delivery-route"><span>Mercado</span><svg class="icon" viewBox="0 0 24 24" fill="var(--cream)" stroke="currentColor" stroke-width="1.65" aria-hidden="true"><path d="M3 6h11v11H3zm11 4h4l3 4v3h-7"/><circle cx="7" cy="18" r="2"/><circle cx="18" cy="18" r="2"/></svg><span>Casa</span></div><button class="btn" data-delivery-next="0">Ver estoque novamente</button>'
 ];
 deliveryButtons.forEach((b,n)=>b.setAttribute('aria-pressed',String(n===i)));
 ds.classList.remove('swap');ds.innerHTML=pages[i];void ds.offsetWidth;ds.classList.add('swap');
 if(focus){const h=ds.querySelector('h3');h.tabIndex=-1;h.focus({preventScroll:true});}
}
deliveryButtons.forEach(b=>b.addEventListener('click',()=>stageDelivery(Number(b.dataset.delivery))));
ds.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.dataset.order){order=getAvailable(b.dataset.order);stageDelivery(order?1:0,true);}
 else if(b.hasAttribute('data-ship')){
  const p=getAvailable(order?.id);if(!p){stageDelivery(0,true);return;}
  p.stock--;paidOrder=p;order=null;stageDelivery(2,true);
  if(phoneStage===1){searchItems();paintProduct();}else if((phoneStage===2||phoneStage===3)&&!getAvailable(chosen?.id))show(phoneStage);
 }else if(b.dataset.deliveryNext!==undefined){stageDelivery(Number(b.dataset.deliveryNext),true);}
});
stageDelivery(0);
