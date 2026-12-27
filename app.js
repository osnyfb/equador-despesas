'use strict';
const DB_NAME='equador_despesas_2027', DB_VERSION=1, STORE='state';
const DEFAULT_PEOPLE=['Osny','Karen','Salah','Maria','Enzo'];
let db, state={expenses:[],settlements:[],people:DEFAULT_PEOPLE,rate:5.5,iofRate:3.5,updatedAt:null};
const $=id=>document.getElementById(id);
const money=(n,c='USD')=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:c}).format(Number(n)||0);
const dateBR=s=>s?new Date(s+'T12:00:00').toLocaleDateString('pt-BR'):'—';
function openDB(){return new Promise((resolve,reject)=>{const req=indexedDB.open(DB_NAME,DB_VERSION);req.onupgradeneeded=()=>req.result.createObjectStore(STORE);req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});}
function dbGet(){return new Promise((resolve,reject)=>{const r=db.transaction(STORE,'readonly').objectStore(STORE).get('main');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});}
function dbPut(value){return new Promise((resolve,reject)=>{const tx=db.transaction(STORE,'readwrite');tx.objectStore(STORE).put(value,'main');tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});}
async function persist(){state.updatedAt=new Date().toISOString();await dbPut(state);try{localStorage.setItem('equador_despesas_local_backup',JSON.stringify(state));}catch(e){console.warn('Cópia secundária local indisponível',e);}$('backupInfo').textContent='Salvamento automático atualizado: '+new Date(state.updatedAt).toLocaleString('pt-BR')+' • cópia secundária local quando permitida.';}
function toast(msg){const t=$('toast');t.textContent=msg;t.classList.remove('hidden');clearTimeout(toast.timer);toast.timer=setTimeout(()=>t.classList.add('hidden'),2600);}
function showTab(id){document.querySelectorAll('.section').forEach(x=>x.classList.toggle('active',x.id===id));document.querySelectorAll('.tab').forEach(x=>x.classList.toggle('active',x.dataset.tab===id));if(id==='dashboard')renderDashboard();if(id==='expenses')renderExpenses();if(id==='settings')renderSettings();window.scrollTo(0,0);}
function today(){const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}
function payerOptions(selected){$('payer').innerHTML=state.people.map(p=>`<option ${p===selected?'selected':''}>${esc(p)}</option>`).join('');}
function renderPeopleChecks(selected=state.people){$('participants').innerHTML=state.people.map((p,i)=>`<label class="person"><input type="checkbox" class="partCheck" value="${esc(p)}" ${selected.includes(p)?'checked':''}><span>${esc(p)}</span></label>`).join('');}

function renderSettlementOptions(){
 const from=$('settlementFrom'),to=$('settlementTo'),oldFrom=from.value,oldTo=to.value;
 from.innerHTML=state.people.map(p=>`<option value="${esc(p)}">${esc(p)}</option>`).join('');
 to.innerHTML=state.people.map(p=>`<option value="${esc(p)}">${esc(p)}</option>`).join('');
 from.value=state.people.includes(oldFrom)?oldFrom:state.people[0];
 to.value=state.people.includes(oldTo)&&oldTo!==from.value?oldTo:(state.people[1]||state.people[0]);
}
function resetSettlementForm(){
 $('settlementDate').value=today();$('settlementAmount').value='';$('settlementMethod').value='Pix';$('settlementNotes').value='';
 renderSettlementOptions();updateSettlementHint();
}
function updateSettlementHint(){
 const balances=calculate().balances,from=$('settlementFrom').value,to=$('settlementTo').value;
 const debt=Math.max(0,-(balances[from]||0)),credit=Math.max(0,balances[to]||0),max=Math.min(debt,credit);
 $('settlementHint').textContent=from===to?'Quem pagou e quem recebeu precisam ser pessoas diferentes.':`Saldo devedor de ${from}: ${money(debt,'BRL')}. ${to} tem a receber ${money(credit,'BRL')}. Acerto possível entre eles: até ${money(max,'BRL')}.`;
}
function selectAllPeople(v){document.querySelectorAll('.partCheck').forEach(c=>c.checked=v);updateFormCalc();}
function openNewExpense(){resetForm();showTab('new');}
function updateRateVisibility(){const isUsd=$('currency').value==='USD';$('expenseRateWrap').classList.toggle('hidden',!isUsd);$('expenseRate').required=isUsd;if(isUsd&&!$('expenseRate').value)$('expenseRate').value=state.rate;}
function resetForm(){ $('expenseForm').reset();$('expenseId').value='';$('formTitle').textContent='Nova despesa';$('date').value=today();$('applyIof').checked=false;$('expenseRate').value=state.rate;payerOptions(state.people[0]);renderPeopleChecks(state.people);$('iofLabel').textContent=state.iofRate.toLocaleString('pt-BR')+'%';updateRateVisibility();updateFormCalc(); }
function getParticipants(){return [...document.querySelectorAll('.partCheck:checked')].map(x=>x.value)}
function expenseRate(e){return Number(e.exchangeRate)>0?Number(e.exchangeRate):state.rate;}
function expenseBrl(e){let n=Number(e.amount)||0;let base=e.currency==='USD'?n*expenseRate(e):n;return base*(e.applyIof?1+state.iofRate/100:1);}
function expenseUsd(e){let n=Number(e.amount)||0;return e.currency==='USD'?n*(e.applyIof?1+state.iofRate/100:1):expenseBrl(e)/state.rate;}
function updateFormCalc(){let amount=Number($('amount').value)||0,cur=$('currency').value,parts=getParticipants();let rate=cur==='USD'?(Number($('expenseRate').value)||state.rate):state.rate;let brl=(cur==='USD'?amount*rate:amount)*($('applyIof').checked?1+state.iofRate/100:1);$('formCalc').classList.toggle('hidden',!amount);$('formCalc').textContent=amount?`Estimativa: ${money(brl,'BRL')} • ${money(brl/state.rate,'USD')} • ${parts.length?money(brl/parts.length,'BRL')+' por participante':'selecione participantes'}`:'';}
['amount','currency','applyIof','expenseRate'].forEach(id=>$(id).addEventListener('input',()=>{if(id==='currency')updateRateVisibility();updateFormCalc();}));document.addEventListener('change',e=>{if(e.target.classList.contains('partCheck'))updateFormCalc();});
$('expenseForm').addEventListener('submit',async e=>{e.preventDefault();const parts=getParticipants();if(!parts.length){toast('Selecione ao menos uma pessoa para dividir.');return;}const amount=Number($('amount').value);if(!(amount>0)){toast('Informe um valor válido.');return;}const id=$('expenseId').value||crypto.randomUUID();const item={id,date:$('date').value,category:$('category').value,description:$('description').value.trim(),amount,currency:$('currency').value,exchangeRate:$('currency').value==='USD'?(Number($('expenseRate').value)||state.rate):null,payer:$('payer').value,payment:$('payment').value,applyIof:$('applyIof').checked,participants:parts,notes:$('notes').value.trim(),createdAt:new Date().toISOString()};const idx=state.expenses.findIndex(x=>x.id===id);if(idx>=0)state.expenses[idx]=item;else state.expenses.unshift(item);await persist();toast('Despesa salva neste aparelho.');showTab('dashboard');});
function editExpense(id){const e=state.expenses.find(x=>x.id===id);if(!e)return;showTab('new');$('expenseId').value=e.id;$('formTitle').textContent='Editar despesa';$('date').value=e.date;$('category').value=e.category;$('description').value=e.description;$('amount').value=e.amount;$('currency').value=e.currency;$('expenseRate').value=expenseRate(e);$('payment').value=e.payment;$('applyIof').checked=e.applyIof;payerOptions(e.payer);renderPeopleChecks(e.participants);$('notes').value=e.notes||'';updateFormCalc();}
async function deleteExpense(id){if(!confirm('Excluir esta despesa?'))return;state.expenses=state.expenses.filter(x=>x.id!==id);await persist();renderExpenses();renderDashboard();toast('Despesa excluída.');}
function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function renderExpenses(){let q=($('searchExpenses').value||'').toLowerCase();let arr=state.expenses.filter(e=>[e.description,e.category,e.payer,e.notes].join(' ').toLowerCase().includes(q)).sort((a,b)=>b.date.localeCompare(a.date));$('expenseList').innerHTML=arr.length?arr.map(e=>`<div class="expense"><div style="min-width:0"><div class="expense-title">${esc(e.description)}</div><div class="expense-meta">${dateBR(e.date)} • ${esc(e.category)} • pagou: ${esc(e.payer)}</div><span class="pill">${e.participants.length} participante(s)${e.applyIof?' • IOF':''}</span></div><div><div class="amount">${money(e.amount,e.currency)}</div><div class="actions" style="margin-top:7px;justify-content:flex-end"><button class="iconbtn" onclick="editExpense('${e.id}')">Editar</button><button class="iconbtn" onclick="deleteExpense('${e.id}')">×</button></div></div></div>`).join(''):'<div class="empty"><b>Nenhum lançamento encontrado</b>Cadastre uma despesa ou altere a busca.</div>';}
function calculate(){let balances=Object.fromEntries(state.people.map(p=>[p,0])),totBrl=0,totUsd=0,cat={};for(const e of state.expenses){const brl=expenseBrl(e),usd=expenseUsd(e);totBrl+=brl;totUsd+=usd;cat[e.category]=(cat[e.category]||0)+brl;balances[e.payer]=(balances[e.payer]||0)+brl;const share=brl/e.participants.length;for(const p of e.participants)balances[p]=(balances[p]||0)-share;}for(const s of (state.settlements||[])){balances[s.from]=(balances[s.from]||0)+(Number(s.amount)||0);balances[s.to]=(balances[s.to]||0)-(Number(s.amount)||0);}return {balances,totBrl,totUsd,cat};}
function renderDashboard(){const c=calculate();renderSettlementOptions();renderSettlementList();updateSettlementHint();$('totalUsd').textContent=money(c.totUsd);$('totalBrl').textContent=money(c.totBrl,'BRL');$('countExpenses').textContent=state.expenses.length;$('totalUsdSub').textContent=state.expenses.length+' lançamento(s)';const active=Object.values(c.balances).filter(v=>Math.abs(v)>.01).length;$('settleCount').textContent=active;$('balances').innerHTML=state.expenses.length?state.people.map(p=>{let v=c.balances[p]||0;return `<div class="balance-row"><div><b>${esc(p)}</b><div class="small muted">${v>0.01?'Tem a receber':v<-.01?'Tem a pagar':'Está equilibrado'}</div></div><b class="${v>0.01?'positive':v<-.01?'negative':''}">${money(Math.abs(v),'BRL')} ${v>0.01?'↑':v<-.01?'↓':''}</b></div>`}).join('')+settlementHTML(c.balances):'<div class="empty"><b>Nenhuma despesa ainda</b>Os saldos aparecerão aqui.</div>';$('categories').innerHTML=Object.keys(c.cat).length?Object.entries(c.cat).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`<div class="total-line"><span>${esc(k)}</span><b>${money(v,'BRL')}</b></div>`).join(''):'Os gráficos aparecerão após os primeiros lançamentos.';}

function renderSettlementList(){
 const arr=[...(state.settlements||[])].sort((a,b)=>b.date.localeCompare(a.date)||String(b.createdAt||'').localeCompare(String(a.createdAt||'')));
 $('settlementList').innerHTML=arr.length?arr.map(s=>`<div class="expense"><div style="min-width:0"><div class="expense-title">${esc(s.from)} pagou → ${esc(s.to)}</div><div class="expense-meta">${dateBR(s.date)} • ${esc(s.method||'—')}${s.notes?' • '+esc(s.notes):''}</div></div><div><div class="amount">${money(s.amount,'BRL')}</div><div class="actions" style="margin-top:7px;justify-content:flex-end"><button class="iconbtn" onclick="deleteSettlement('${s.id}')">Desfazer ×</button></div></div></div>`).join(''):'<div class="empty">Nenhum acerto registrado.</div>';
}
$('settlementForm').addEventListener('submit',async e=>{
 e.preventDefault();
 const from=$('settlementFrom').value,to=$('settlementTo').value,amount=Number($('settlementAmount').value);
 if(!from||!to||from===to){toast('Escolha duas pessoas diferentes.');return;}
 if(!(amount>0)){toast('Informe um valor válido.');return;}
 const balances=calculate().balances,debt=Math.max(0,-(balances[from]||0)),credit=Math.max(0,balances[to]||0),limit=Math.min(debt,credit);
 if(amount>limit+0.009){toast(`O acerto não pode superar ${money(limit,'BRL')} entre essas pessoas.`);return;}
 state.settlements=state.settlements||[];
 state.settlements.unshift({id:crypto.randomUUID(),date:$('settlementDate').value,from,to,amount,method:$('settlementMethod').value,notes:$('settlementNotes').value.trim(),createdAt:new Date().toISOString()});
 await persist();resetSettlementForm();renderDashboard();toast('Acerto registrado. Saldos atualizados.');
});
async function deleteSettlement(id){
 if(!confirm('Desfazer este acerto? Os saldos serão recalculados.'))return;
 state.settlements=(state.settlements||[]).filter(s=>s.id!==id);
 await persist();renderDashboard();toast('Acerto removido e saldos recalculados.');
}
$('settlementFrom').addEventListener('change',updateSettlementHint);
$('settlementTo').addEventListener('change',updateSettlementHint);
function settlementHTML(balances){let creditors=Object.entries(balances).filter(([,v])=>v>0.01).map(([n,v])=>({n,v})).sort((a,b)=>b.v-a.v);let debtors=Object.entries(balances).filter(([,v])=>v<-.01).map(([n,v])=>({n,v:-v})).sort((a,b)=>b.v-a.v);let rows=[];let i=0,j=0;while(i<debtors.length&&j<creditors.length){let v=Math.min(debtors[i].v,creditors[j].v);if(v>.01)rows.push(`<div class="total-line"><span>${esc(debtors[i].n)} paga → ${esc(creditors[j].n)}</span><b>${money(v,'BRL')}</b></div>`);debtors[i].v-=v;creditors[j].v-=v;if(debtors[i].v<.01)i++;if(creditors[j].v<.01)j++;}return rows.length?`<div class="divider"></div><h3>Acerto sugerido entre vocês</h3>${rows.join('')}`:'';}
function renderSettings(){$('rate').value=state.rate;$('iofRate').value=state.iofRate;$('peopleSettings').innerHTML=state.people.map((p,i)=>`<div class="field"><label>Participante ${i+1}</label><input class="personName" data-i="${i}" value="${esc(p)}" maxlength="30"></div>`).join('');$('iofLabel').textContent=state.iofRate.toLocaleString('pt-BR')+'%';}
async function saveSettings(){let rate=Number($('rate').value),iof=Number($('iofRate').value);if(!(rate>0)||iof<0||iof>100){toast('Confira a cotação e o IOF.');return;}state.rate=rate;state.iofRate=iof;await persist();renderDashboard();toast('Configurações salvas.');}
async function savePeople(){let names=[...document.querySelectorAll('.personName')].map(x=>x.value.trim());if(names.some(x=>!x)||new Set(names.map(x=>x.toLowerCase())).size!==5){toast('Informe cinco nomes diferentes.');return;}const old=state.people;state.expenses.forEach(e=>{e.participants=e.participants.map(p=>names[old.indexOf(p)]||p);e.payer=names[old.indexOf(e.payer)]||e.payer;});state.people=names;await persist();renderSettings();renderDashboard();toast('Participantes atualizados.');}
function downloadBlob(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);}
function exportBackup(){const payload={app:'Equador 2027 • Controle de Despesas',version:1,exportedAt:new Date().toISOString(),state};downloadBlob(new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}),'backup-equador-2027-'+today()+'.json');toast('Backup exportado. Guarde-o em Arquivos ou iCloud Drive.');}
function csvCell(v){return '"'+String(v??'').replace(/"/g,'""')+'"';}
function exportCSV(){const head=['Data','Descrição','Categoria','Valor','Moeda','Cotação USD/BRL da despesa','Pagador','Forma pagamento','IOF aplicado','Participantes','Observações','Total BRL calculado'];const rows=state.expenses.map(e=>[e.date,e.description,e.category,e.amount,e.currency,e.currency==='USD'?expenseRate(e):'',e.payer,e.payment,e.applyIof?'Sim':'Não',e.participants.join('; '),e.notes,expenseBrl(e).toFixed(2)]);const csv='\ufeff'+[head,...rows].map(r=>r.map(csvCell).join(';')).join('\r\n');downloadBlob(new Blob([csv],{type:'text/csv;charset=utf-8'}),'despesas-equador-2027-'+today()+'.csv');toast('CSV exportado.');}
function exportSettlementsCSV(){
 const head=['Data','Quem pagou','Quem recebeu','Valor BRL','Forma de pagamento','Observações'];
 const rows=(state.settlements||[]).map(s=>[s.date,s.from,s.to,Number(s.amount).toFixed(2),s.method,s.notes]);
 const csv='\\ufeff'+[head,...rows].map(r=>r.map(csvCell).join(';')).join('\\r\\n');
 downloadBlob(new Blob([csv],{type:'text/csv;charset=utf-8'}),'acertos-equador-2027-'+today()+'.csv');toast('Histórico de acertos exportado.');
}
async function importBackup(ev){const file=ev.target.files[0];if(!file)return;try{const data=JSON.parse(await file.text());const s=data.state||data;if(!Array.isArray(s.expenses)||!Array.isArray(s.people)||s.people.length!==5)throw new Error('Formato inválido');if(!confirm('Restaurar este backup? Os dados atuais serão substituídos.'))return;state={expenses:s.expenses,settlements:Array.isArray(s.settlements)?s.settlements:[],people:s.people,rate:Number(s.rate)||5.5,iofRate:Number(s.iofRate??3.5),updatedAt:new Date().toISOString()};await persist();renderSettings();renderDashboard();toast('Backup restaurado com sucesso.');}catch(err){toast('Não foi possível ler esse backup.');}finally{ev.target.value='';}}
async function clearAllData(){if(!confirm('Tem certeza? Todas as despesas e configurações serão apagadas deste aparelho.'))return;if(!confirm('Última confirmação: você já exportou um backup?'))return;state={expenses:[],settlements:[],people:DEFAULT_PEOPLE,rate:5.5,iofRate:3.5,updatedAt:null};await persist();renderSettings();renderDashboard();toast('Dados apagados.');}
function updateNetwork(){const on=navigator.onLine;$('netStatus').textContent=on?'● Online':'● Offline';$('netStatus').style.color=on?'#c8f7df':'#ffe1a6';}
async function init(){db=await openDB();if(navigator.storage&&navigator.storage.persist){try{await navigator.storage.persist();}catch(e){}}let saved=await dbGet();if(!saved){try{const mirror=localStorage.getItem('equador_despesas_local_backup');if(mirror)saved=JSON.parse(mirror);}catch(e){}}if(saved){state=saved;state.settlements=Array.isArray(state.settlements)?state.settlements:[];await persist();}else await persist();payerOptions(state.people[0]);renderPeopleChecks(state.people);renderSettings();resetSettlementForm();renderDashboard();updateNetwork();window.addEventListener('online',updateNetwork);window.addEventListener('offline',updateNetwork);if('serviceWorker'in navigator){try{await navigator.serviceWorker.register('./sw.js');}catch(e){console.warn('SW não registrado',e);}}}
init().catch(e=>{alert('Não foi possível iniciar o armazenamento local. Abra o app novamente no Safari.');console.error(e);});
