// Check a message: paste any words and see the clues marked while you type. Nothing is saved.
const TRY=[['Fake bank SMS','Dear customer, your Marudham Bank account will be blocked today. Complete KYC at marudham-bank-kyc.example within 30 minutes and share the OTP. Call 90000 03301.'],
['Trading group, Tanglish','VIP group la 30% weekly profit guaranteed nu sonnanga. neithal-lnvest.example la account open panni 5,000 neithal.pay1@ybl ku anuppinen. Ippo profit edukka fee katta solranga.'],
['Job offer, Tamil','விமான நிலைய வேலை என்று சொன்னார்கள். பதிவுக் கட்டணம் ₹1,770 kurinji.hr@okicici க்கு அனுப்பினேன். இணையதளம் kurinji-j0bs.example.'],
['A normal message','Your order from Theni Hill Coffee is ready. Please collect it at the shop on Friday morning.']]
let tryText=TRY[1][1]
function answerHTML(){
 if(!tryText.trim())return '<h2>Nothing to check yet</h2><p>Paste or type a message on the left.</p>'
 const r=Kaval.review([{id:'MESSAGE',district:'Not given',language:'',story:tryText,payee:'',contact:'',role:'unknown'}],{demoWatchlist:true}).results[0],g=groupFindings(r.findings),strong=r.signs.some(s=>s.strength==='strong')
 const known=state.data.filter(x=>x.findings.some(f=>f.kind!=='url'&&r.findings.some(y=>y.kind===f.kind&&y.value===f.value))).map(x=>x.id)
 const [title,tone]=strong?['Strong warning signs','red']:r.signs.length?['Some warning signs','amber']:['No warning signs found','']
 return `<h2 class="${tone}" style="font-size:29px" id="tryTitle">${title}</h2><p>${r.signs.length?e(r.type.label)+'. An officer still has to check it.':'This does not mean it is safe. The rules may have missed something.'}</p>
 <p class="story">${storyHTML(tryText,g)}</p>
 ${r.signs.length?`<ul class="signs" style="margin-top:14px">${r.signs.map(s=>`<li><b class="${s.strength==='strong'?'red':'amber'}">${e(s.label)}</b><span class="soft">${e(s.reason.replace('The complaint says','It says'))}</span></li>`).join('')}</ul>`:''}
 ${known.length?`<p style="margin-top:12px"><b>${plural(known.length,'complaint')} in this set ${known.length===1?'has':'have'} the same clue.</b> <button data-case="${e(known[0])}">Open ${e(known[0])}</button></p>`:''}
 ${g.length?`<h3 style="margin-top:16px">Clues found</h3><ol class="found">${g.map((x,i)=>`<li><b>${i+1}</b><div><span class="id">${e(tidy(x.items[0].value))}</span><p>${x.lines.map(l=>`<b>${e(upper(l.kinds.join(', ')))}</b> <span class="soft">${e(l.reason)}</span>`).join('<br>')}</p></div></li>`).join('')}</ol>`:''}`
}
function drawCheck(){
 $('view-check').innerHTML=`<div class="page"><h2 style="font-size:clamp(25px,2.6vw,37px)">Got a strange message? Paste it here.</h2><div class="try"><section class="panel"><textarea id="tryBox" aria-label="Message to check" maxlength="4000" spellcheck="false">${e(tryText)}</textarea>
 <div class="sites" role="group" aria-label="Examples">${TRY.map((t,i)=>`<button data-try="${i}">${t[0]}</button>`).join('')}</div>
 ${Api.app?'<button id="tryPicture">Read a screenshot</button> <span id="tryNote" class="soft" role="status">The AI on this computer copies the words. Nothing is uploaded.</span><input type="file" id="tryFile" accept="image/png,image/jpeg,image/webp" hidden aria-label="Screenshot">':'<p class="soft">Reading a screenshot needs the KAVAL app.</p>'}</section>
 <section class="panel" id="tryAnswer" aria-live="polite">${answerHTML()}</section></div></div>`
 if(Api.app){
  $('tryPicture').onclick=()=>$('tryFile').click()
  $('tryFile').onchange=async ev=>{
   const f=ev.target.files[0];if(!f)return
   $('tryPicture').disabled=true;$('tryNote').textContent='Reading the picture. This can take a minute on a normal laptop.'
   try{const got=await Api.readPicture(f);tryText=got.text;drawCheck();$('tryNote').textContent='Check the words against the picture. The AI can misread small or unusual letters.'}catch(err){$('tryNote').textContent=err.message;$('tryPicture').disabled=false}
  }
 }
}
$('view-check').oninput=ev=>{if(ev.target.id==='tryBox'){tryText=ev.target.value;$('tryAnswer').innerHTML=answerHTML()}}
$('view-check').onclick=ev=>{const b=ev.target.closest('button');if(b?.dataset.try){tryText=TRY[+b.dataset.try][1];drawCheck()}else if(b?.dataset.case)openCase(b.dataset.case)}
