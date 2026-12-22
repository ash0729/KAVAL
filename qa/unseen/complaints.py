"""36 invented complaints written by hand after the rules were finished, to test them on wording they were not built on.
Each entry: language, group (letter = same scam, '' = alone), story, payee, contact, role, clues that should be found.
Clues are phone numbers, payment IDs, sites and Telegram names used by the scammer. A complainant's own number is not a clue."""
E,T,X='English','Tamil','Tanglish'
ROWS=[
(E,'A','I needed money for my shop and found vaanam-loan.example. They approved two lakh but wanted Rs 2,360 as file charge first.','vaanam.credit@ybl','','unknown',['vaanam-loan.example']),
(X,'A','Loan app la 50,000 kedaikum nu sonnanga. File charge 2,360 vaanam.credit@ybl ku pottu vitten. Loan varala.','','','unknown',['vaanam.credit@ybl']),
(T,'A','கடன் தருவதாக 90000 71001 என்ற எண்ணில் இருந்து அழைத்தார்கள். vaanam-loan.example என்ற தளத்தில் விண்ணப்பித்தேன்.','','','unknown',['+919000071001','vaanam-loan.example']),
(E,'A','A lady called from +91-90000-71001 about an instant loan. After I paid, she stopped answering.','','','unknown',['+919000071001']),
(E,'B','A man I met on a wedding site said he posted a gift. Then customs asked for Rs 18,900 on customs.clear@okaxis to release the parcel.','','','unknown',['customs.clear@okaxis']),
(X,'B','Parcel la gold irukku, customs fee kattunga nu 9000072002 la irundhu call. customs.clear@okaxis ku 9,000 anuppinen.','','','unknown',['+919000072002','customs.clear@okaxis']),
(T,'B','வெளிநாட்டில் இருந்து பரிசு வந்துள்ளது, சுங்கக் கட்டணம் கட்ட வேண்டும் என்று 09000072002 எண்ணில் இருந்து மிரட்டினார்கள்.','','','unknown',['+919000072002']),
(E,'C','SMS said my power will be cut tonight. The link minsaram-bill.example/pay asked for my card. Call 90000-73003 was given.','','','unknown',['minsaram-bill.example','+919000073003']),
(X,'C','Current bill kattala nu message. 90000 73003ku call pannen, oru app install panna sonnanga, 14,200 poiduchu.','','','unknown',['+919000073003']),
(T,'C','மின்சாரம் துண்டிக்கப்படும் என்று குறுஞ்செய்தி வந்தது. https://minsaram-bill.example/k/7 இணைப்பை அழுத்தினேன். பணம் போய்விட்டது.','','','unknown',['minsaram-bill.example']),
(E,'D','Rating hotels for money. The Telegram admin @task_ravi_vip paid me 200 first, then took 64,000 through dailytask@ibl.','','','unknown',['@task_ravi_vip','dailytask@ibl']),
(X,'D','Part time job, like potta kaasu. t.me/task_ravi_vip group la sernthen. 22,000 loss.','','','unknown',['@task_ravi_vip']),
(X,'D','Daily 1500 varumnu solli dailytask@ibl ku 8 thadava kaasu vaanginaanga.','','','unknown',['dailytask@ibl']),
(E,'E','My daughter was promised a scholarship on www.scholar-aid.example if we paid a Rs 1,180 form fee.','','','unknown',['scholar-aid.example']),
(T,'E','கல்வி உதவித்தொகை தருவதாக scholar-aid.example தளத்தில் பதிவு செய்யச் சொன்னார்கள். 90000 75005 வாட்ஸ்அப் எண்.','','','unknown',['scholar-aid.example','+919000075005']),
(E,'E','WhatsApp number 9000075005 sent my son a fake scholarship letter with a college seal.','','','unknown',['+919000075005']),
(E,'F','Siragu coin was going to triple. I sent money to siragu.pay@axl from my own UPI selvi.k@okhdfcbank and the site siragu-coin.example closed.','','','unknown',['siragu.pay@axl','siragu-coin.example']),
(X,'F','Coin la invest panna sonnanga siragu-coin[.]example la. Ippo site open aagala.','','','unknown',['siragu-coin.example']),
(T,'F','கிரிப்டோ முதலீடு என்று சொல்லி siragu.pay@axl கணக்கிற்கு ஒரு லட்சம் வாங்கிக்கொண்டார்கள்.','','','unknown',['siragu.pay@axl']),
(E,'','I ordered a phone cover and got an empty box. The seller page was called Mani Mobiles. No number is given.','','','unknown',[]),
(X,'','En number 90000 81111. OTP ketaanga, naan kudukkala. Call vandha number 90000 82222.','','','unknown',['+919000082222']),
(T,'','என் பெயரில் யாரோ போலி கணக்கு தொடங்கியுள்ளார்கள். எந்த எண்ணும் தெரியாது.','','','unknown',[]),
(E,'','Caller said the number was nine zero zero zero zero eight three three three three. He took my card details.','','','unknown',['+919000083333']),
(X,'','QR code scan panna sonnan, scan panna udane 5,500 debit. Avan ID rk dot store at ybl nu irundhuchu.','','','unknown',['rk.store@ybl']),
(T,'','௯௦௦௦௦௮௪௪௪௪ என்ற எண்ணில் இருந்து வங்கி அதிகாரி என்று பேசினார். பின் எண் கேட்டார்.','','','unknown',['+919000084444']),
(E,'','Bought a used bike online. Paid Rs 15,000 advance to bike.sale@paytm. The seller blocked me on 90000 85555.','','','unknown',['bike.sale@paytm','+919000085555']),
(X,'','House rent ku advance 10,000 kekraan. Army officer nu solraan. 90000 86666 number, Aadhaar 4321 8765 2109 anuppinaan.','','','unknown',['+919000086666']),
(T,'','வீட்டுக் கடன் வட்டி குறைப்பதாக 90000 87777 எண்ணில் பேசினார். transaction 412290008777 மட்டும் உள்ளது.','','','unknown',['+919000087777']),
(E,'','I reported it to my bank help line 1800 200 9999 on 12/11/2026. The thief used gate-pass.example to collect my details.','','','unknown',['gate-pass.example']),
(X,'','Insta la dress order panninen, page peru @kolusu.boutique. GPay number 90000 88888 ku 1,299 anuppinen.','','','unknown',['+919000088888']),
(T,'','ஆன்லைன் விளையாட்டில் பணம் இரட்டிப்பாகும் என்று vetri-play.example தளத்தில் ₹3,000 கட்டினேன்.','','','unknown',['vetri-play.example']),
(E,'','They made me share my screen with an app and moved Rs 88,000. UTR 902211334455. The caller used +44 7700 900123.','','','unknown',['+447700900123']),
(X,'','Avan site peru vetri play dot example. Naan 2,000 pottuten.','','','unknown',['vetri-play.example']),
(T,'','முதலீட்டுக்கு 20% லாபம் என்று thangam.gold@okicici க்கு பணம் கேட்டார்கள். என் எண் 90000 89999.','','','unknown',['thangam.gold@okicici']),
(E,'','An email from support@parcel-desk.example asked me to pay a delivery fee at parcel-desk.example/pay.','','','unknown',['parcel-desk.example']),
(X,'','Doctor appointment ku 10 rupees pay panna sonnanga. Link la pin pottathum 45,000 pochu. Link gnabagam illa.','','','unknown',[]),
]
# The last site above and "vetri play dot example" are the same scam, written two ways.
SAME=[(31,33)]
