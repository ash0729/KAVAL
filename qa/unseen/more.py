"""Invented posts and site names for the four newer patrol categories: loans, jobs, shopping, and bills and refunds.
Each line: category, 1 for a scam or 0 for honest, then the text. Every number, payment ID and site is made up.
Names of real companies and offices appear only as words that scammers borrow.
FIRST was used while the rules were written, so it proves nothing by itself.
SECOND was run once: 16 of its 48 scams were listed and none of its 40 honest lines. The rules were then made wider with it in view, so it no longer counts as unseen.
LATER was written after that and was run once. Only LATER is shown on the Proof page. Do not change a rule after reading it: write a new list instead.
We wrote both the rules and these lists, so they say how much is missed, not how good KAVAL will be on real posts."""
FIRST='''
loans|1|Need money today? Loan up to 5 lakh, no CIBIL check, no documents. Pay file charge 1,499 to quickfin.desk@ybl first
loans|1|உடனடி கடன் 2 லட்சம், ஆவணம் தேவையில்லை. முன்பணம் 999 மட்டும். 90000 62001
loans|1|Personal loan 10 nimishathula. CIBIL illana paravaillai. WhatsApp 90000 62002
loans|1|Your loan of Rs 3,00,000 is sanctioned. Send GST amount Rs 4,200 to loan.release@okaxis and we credit it in 30 minutes
loans|1|Pay your due before 6 pm or your photo goes to all contacts. Loan app support 90000 62003
loans|1|Bajaj Finserv festival loan approved for you. Apply at bajaj-festive-loan.example
loans|1|Install kaasu-kadan.example app and allow contacts and gallery to get 20,000 in your account
loans|1|kadan venuma? 1% vatti mattum. Agreement charge 2500 katta vendum. kadan.udhavi@paytm
loans|1|First EMI in advance and the rest is yours, loan released same day. dhan.sahayam@ibl
loans|1|மகளிர் குழு கடன் 1 லட்சம், வட்டி இல்லா கடன். பதிவுக் கட்டணம் 550 அனுப்பவும் magalir.kadan@axl
loans|1|instant-kadan-app.example
loans|1|cash-in-5minutes-loan.example
loans|0|Paid the last EMI of my bike loan today. Feels great
loans|0|Education loan interest went up again. Anyone else facing this in Salem?
loans|0|Gold loan camp at our branch in Karur on Friday. Bring your ID card. Kurinji Finance, 90000 62051
loans|0|My uncle runs a loan consultancy in Erode for home buyers. Call 90000 62052 for an appointment
loans|0|Never pay a fee before a loan. If someone asks, call 1930
loans|0|loan-word-dictionary.example
loans|0|We help farmers fill crop loan forms, no fee, at the panchayat office. 90000 62053
loans|0|Home loan at 8.4 percent, processing fee 0.5 percent as per bank rules. Visit us in Tiruppur. 90000 62054
jobs|1|Like YouTube videos and earn 3,000 per day. Join t.me/likepay_tn
jobs|1|Railway ticket checker posting, no exam, 4 lakhs only. Contact 90000 62101
jobs|1|வீட்டிலிருந்தே டைப்பிங் வேலை, தினமும் 1,500. பதிவுக் கட்டணம் 350 அனுப்பவும். velai.pathivu@ybl
jobs|1|Congratulations, your resume is selected for Infosys Chennai. Pay refundable laptop deposit 6,500 to hr.infy.join@okicici
jobs|1|Singapore la data entry job, 1.8 lakh salary, visit visa podhum. WhatsApp 90000 62102
jobs|1|Pen packing work at home, weekly 9,000. Kit fee 799 gpay to packing.home@paytm
jobs|1|Airport ground staff direct joining. Uniform charge 2,300 first. airport-staff-joining.example
jobs|1|Part time velai, mobile podhum, dhinamum 2000 sambathikkalam. Telegram @parttime_kovai
jobs|1|Amazon work from home, review products and get paid daily. amazon-review-task.example
jobs|1|Offer letter ready. Send 1,200 for document verification to hrdesk.tn@axl before 5 pm to confirm the slot
jobs|1|Thailand customer chat support job, free visa, passport is enough. 90000 62103
jobs|1|easy-typing-jobs-daily.example
jobs|0|We need two cooks for our mess in Madurai. Salary 18,000. Call 90000 62151
jobs|0|My brother got a job at TCS after six interviews. So proud
jobs|0|Walk-in interview on Saturday for nurses at Agasthiyar hospital, Trichy. Bring certificates. 90000 62152
jobs|0|TNPSC Group 4 coaching class starts Monday in Theni. Fee 3,000 for three months. 90000 62153
jobs|0|Delivery boys wanted in Vellore, own bike, 700 per day. Call 90000 62154
jobs|0|வேலை தேடுகிறேன், கணக்காளர், 5 வருட அனுபவம். சேலம்
jobs|0|We never ask for a registration fee. Apply only at our office in Hosur. 90000 62155
jobs|0|job-fair-madurai.example
jobs|0|Interview tips for freshers: sleep well, reach early
shopping|1|iPhone 15 for just Rs 4,999, closing sale today. Pay full amount to imobile.deal@ybl
shopping|1|Your parcel is on hold at Chennai customs. Pay Rs 49 to release at post-track-pay.example
shopping|1|நீங்கள் பரிசு வென்றுள்ளீர்கள்! கார் பெற வரி 5,000 செலுத்தவும். 90000 62201
shopping|1|Flipkart anniversary lucky draw. Spin and win at flipkart-spin-gift.example
shopping|1|Army officer transferred, selling Activa for 15,000. Will courier it after you pay the transport charge. 90000 62202
shopping|1|Kanchipuram silk sarees 90% off today only, no COD. pattu-sale-90off.example
shopping|1|Amazon customer care number 90000 62203, call for a refund in 10 minutes
shopping|1|To get your refund scan this QR and enter your UPI PIN. refund.desk@okaxis
shopping|1|Customs seized mobiles for sale, Samsung Galaxy Rs 3,500 each. Advance only. seized.mobile@paytm
shopping|1|Delivery failed because of a wrong address. Update it and pay Rs 25 at redeliver-parcel-in.example
shopping|1|KBC lottery 25 lakh. Call the manager on 90000 62204 to claim
shopping|1|flash-sale-winner-gift.example
shopping|0|New cotton sarees arrived at our shop in Erode, 20% off for Pongal. Call 90000 62251
shopping|0|My order came two days late but the packing was good
shopping|0|Laptop service from Rs 500, all brands, Kovai. 90000 62252
shopping|0|Homemade pickle, courier all over Tamil Nadu. Advance payment by UPI amma.pickle@okaxis
shopping|0|Selling my old fridge, Rs 4,000, pick up from Anna Nagar. 90000 62253
shopping|0|I won second prize in the drawing competition!
shopping|0|Flipkart refund took five days but it came
shopping|0|kumaran-saree-shop.example
shopping|0|Beware of fake parcel messages. India Post never asks for a fee on SMS
bills|1|Dear consumer your electricity will be disconnected tonight 9.30 pm because last month bill was not updated. Call officer 90000 62301
bills|1|உங்கள் மின் இணைப்பு இன்று இரவு துண்டிக்கப்படும். உடனே அழைக்கவும் 90000 62302
bills|1|Income tax refund of Rs 15,490 approved. Verify your account at itr-refund-claim.example
bills|1|Traffic e-challan unpaid. Pay Rs 1,000 or go to court. echallan-pay-tn.example
bills|1|PM Kisan 14th instalment pending, update Aadhaar at pmkisan-kyc-update.example
bills|1|FASTag will be blocked today. Do the KYC with 90000 62303
bills|1|Free laptop scheme for students, register now at free-laptop-tn.example, application fee 99
bills|1|EPFO: your PF bonus is ready. Click epf-bonus-claim.example
bills|1|TNEB officer pesuren. Unga current bill update aagala, inaikku cut aagum. 90000 62304 ku call pannunga
bills|1|அரசு இலவச வீடு திட்டம். பதிவு கட்டணம் 500 அனுப்பவும் veedu.thittam@ybl
bills|1|LIC policy lapsed. Pay Rs 2,100 to lic.revival@ibl to get the bonus
bills|1|tneb-bill-update.example
bills|0|Power cut in Tambaram from 9 am to 5 pm tomorrow for maintenance
bills|0|Paid the EB bill online in two minutes. Good service
bills|0|We help with income tax filing in Salem. Fee 800. Call 90000 62351
bills|0|Pension camp at the collectorate on Tuesday. Bring your Aadhaar card
bills|0|Traffic fine near Koyambedu again, wear your helmet friends
bills|0|My scholarship came this week, thank you teachers
bills|0|e-Sevai centre in Karur: ration card and Aadhaar corrections. 90000 62352
bills|0|The electricity board never sends a private number. Pay on tnpdcl.org
bills|0|scheme-of-work-teachers.example
bills|0|அரசு பள்ளியில் நாளை விடுமுறை
'''
SECOND='''
loans|1|Business loan sanctioned in your name, 8 lakhs. TDS amount 3,150 to be cleared today itself: funding.cell@okhdfcbank
loans|1|Urgent money? Aadhaar card alone is enough, 50,000 in your account before lunch. 90000 63001
loans|1|We tried calling you. If the due is not cleared tonight, your sister and your office will receive the message. 90000 63002
loans|1|வங்கிகள் மறுத்தாலும் நாங்கள் கடன் தருகிறோம். முதலில் 1,800 கட்டினால் போதும். kadan.tharuvom@ybl
loans|1|Muthoot Finance personal loan at 2% yearly. Fill the form at muthoot-personal-form.example
loans|1|Unga loan ready. Oru chinna security amount mattum pending, 2,999. amount.clear@paytm ku podunga
loans|1|Download the app from rupee-nanban.example, upload PAN and selfie, loan comes in one tea time
loans|1|Agri loan waiver list out. Add your name by paying 250 to waiver.list@ibl
loans|1|Mudra loan officer here. Commission 5% now, balance after the loan is credited. Telegram @mudra_officer_tn
loans|1|Student loan with no parent signature and no papers, chat on t.me/padippu_kadan
loans|1|nocibil-loans-today.example
loans|1|quick-rupee-help.example
loans|0|Our village cooperative society gives crop loans till March. Ask at the office
loans|0|Closed my home loan after 14 years, ate biryani with the whole street
loans|0|Kurinji Finance, Namakkal: gold loan, 9 am to 6 pm. 90000 63051
loans|0|Can anyone suggest a bank with a lower rate for a car loan?
loans|0|The loan app kept calling my mother. I have complained at the cyber crime station
loans|0|கடன் வாங்கி வீடு கட்டினோம், இன்று கிரகப்பிரவேசம்
loans|0|Free class on how EMI is calculated, Sunday, Trichy library
loans|0|I help shops prepare papers for a bank loan. 15 years in Karur. 90000 63052
loans|0|loan-history-museum.example
loans|0|Please return the ladder I gave you on loan, Murugan anna
jobs|1|Hotel ratings needed. 150 rupees for every five stars you give, money on the same evening. t.me/star_rating_tn
jobs|1|VAO post is open through our contact in the collectorate. Seven lakhs, half now. 90000 63101
jobs|1|வீட்டில் இருந்தபடியே சம்பாதிக்க வேண்டுமா? மெழுகுவர்த்தி பேக்கிங், முன்பணம் 650. mezhugu.pack@okaxis
jobs|1|HR from Wipro. You cleared the online round. Pay for the background check, 1,850, at wipro-onboarding-desk.example
jobs|1|Cruise ship helper, 90,000 a month, no English needed. Medical test money first, seafarer.jobs@ybl
jobs|1|Ezhuthu velai, oru page ku 40 rupees. Start panna 500 deposit. ezhuthu.velai@paytm
jobs|1|Malaysia hotel job, go on a visit visa and change it there. 90000 63102
jobs|1|I made 27,000 last week by doing three small tasks before breakfast. Ask her on Telegram @divya_task_guide
jobs|1|Anganwadi worker vacancy, no exam, pay 15,000 token to block the seat. anganwadi.seat@axl
jobs|1|Zoho is hiring from home. Buy the starter kit at zoho-home-career.example
jobs|1|earn-daily-homework-jobs.example
jobs|1|railway-direct-recruitment.example
jobs|0|Tailor needed for our unit in Tiruppur, piece rate, room given. 90000 63151
jobs|0|Resigned today. New job starts in January, a little scared
jobs|0|Free resume writing class for final year students, Dindigul town hall
jobs|0|School van driver wanted, badge licence compulsory, 90000 63152
jobs|0|Got the TNPSC hall ticket, centre is far away in Ariyalur
jobs|0|Our hospital has 4 posts for staff nurses. Interview on 9 January, bring originals. 90000 63153
jobs|0|My cousin lost 40,000 in one of those Telegram task jobs, please warn your friends
jobs|0|சமையல் வேலைக்கு ஆள் தேவை, மதுரை. 90000 63154
jobs|0|career-guidance-school-salem.example
jobs|0|Work from home is making my back hurt
shopping|1|OnePlus sealed box, bill illa, 6,200 final. Google Pay first then I will send by bus. 90000 63201
shopping|1|Speed Post: we could not deliver your item. Reschedule for 18 rupees at speedpost-slot.example
shopping|1|Your order was cancelled. For the money back, share the 16 numbers on the card with 90000 63202
shopping|1|நவராத்திரி அதிர்ஷ்ட குலுக்கல்: நீங்கள் ஒரு ஸ்கூட்டர் வென்றீர்கள். பதிவு செய்ய 90000 63203
shopping|1|Diwali crackers 80% off, whole box 499, pay online only. pattasu-direct.example
shopping|1|Meesho lucky customer list, your number is in it. Open meesho-gift-list.example
shopping|1|Going abroad next week, so selling my Royal Enfield for 22,000. Token 2,000 to book, going.abroad@okicici
shopping|1|Swiggy helpline 90000 63204, we return your money through a small app
shopping|1|Police auction bikes from 9,000. List and payment at auction-bikes-tn.example
shopping|1|Gold coin free with every saree this week. Delivery charge only 120. thanga.pudavai@ybl
shopping|1|mega-loot-sale-90off.example
shopping|1|parcel-customs-clearance-pay.example
shopping|0|Sale on school bags at our Nagercoil shop from Monday. 90000 63251
shopping|0|The courier boy climbed four floors in the rain, gave him tea
shopping|0|We take orders for wedding sweets, 200 boxes and above. 90000 63252
shopping|0|My daughter won a gift in the school lucky draw, a steel lunch box
shopping|0|Second-hand cycle for sale, 1,800, come and see in Tambaram. 90000 63253
shopping|0|Amazon delivered an empty box and gave the refund after two calls
shopping|0|டெலிவரி தாமதம், ஆனால் பொருள் நன்றாக உள்ளது
shopping|0|Terracotta pots, courier across India, UPI or bank transfer. mannpaanai@okaxis
shopping|0|chettinad-handloom-store.example
shopping|0|Exchange offer on old mixers this Friday in Pudukkottai. 90000 63254
bills|1|Your electric meter shows an old due. Supply stops at 10 tonight. Speak to the line inspector 90000 63301
bills|1|IT department: 21,300 is waiting for you. Confirm the bank details on refund-incometax-status.example
bills|1|Vehicle TN caught by the camera without a helmet. Settle 500 at tn-traffic-settle.example
bills|1|மகளிர் உரிமைத் தொகை நிலுவை உள்ளது. பெற இணைப்பில் பதிவு செய்யவும் magalir-thogai.example
bills|1|Ration card e-KYC last day today. Otherwise rice will be stopped. 90000 63302
bills|1|PF withdrawal stuck? I am from the EPFO office, pay 1,100 and it clears. pf.clear@okaxis
bills|1|Free solar roof for 200 houses in your area, application 350 only, solar.veedu@paytm
bills|1|Property tax unpaid, sealing tomorrow. Pay at corporation-tax-pay.example
bills|1|Gas mandram message: subsidy nirutthapadum. Unga 17 digit number anuppunga 90000 63303
bills|1|Pensioners, send your life certificate and the OTP to 90000 63304 or the pension stops
bills|1|free-scooty-scheme-apply.example
bills|1|fastag-kyc-block.example
bills|0|EB office in Ambattur closes at 3 on Saturdays, go early
bills|0|Got my income tax refund in nine days this year
bills|0|Water supply will be late in Velachery because of pipe work
bills|0|I file IT returns for small shops, 90000 63351
bills|0|Collector handed over free bicycles to the school girls today
bills|0|ஓய்வூதியம் இந்த மாதம் சீக்கிரம் வந்தது
bills|0|LIC agent in Sivakasi, policies and claims explained in Tamil. 90000 63352
bills|0|Please switch off the motor, the current bill was 4,300 last time
bills|0|government-school-alumni-theni.example
bills|0|Helmet fine paid at the counter, lesson learnt
'''
LATER='''
loans|1|Shop loan for women, 60,000. Sir will come after you send 700 for the token to sirukadai.token@ybl
loans|1|CIBIL 550? We still say yes. Text your salary to 90000 64001 and get cash by evening
loans|1|Last warning. Clear 4,300 or we make a group with your college friends and your picture. 90000 64002
loans|1|வீட்டுக் கடன் உங்களுக்கு அனுமதிக்கப்பட்டது. ஆவணச் செலவு 3,600 மட்டும் செலுத்தவும். veetukadan.desk@axl
loans|1|HDFC Bank festival top-up loan, fill the details at hdfc-topup-form.example
loans|1|Panam avasarama? Aadhaar mattum podhum, 15 nimishathula account la varum. 90000 64003
loans|1|Car loan, 1 percent yearly, only ten people. Book your name with 1,000 at car.kadan@paytm
loans|1|kaasu-udane.example gives 10,000 to anyone. It asks for your photos and contacts before the first screen
loans|1|Your old loan can be closed at half the amount. Settlement manager, 90000 64004, pay today only
loans|1|Tailoring machine loan from the central scheme, papers cost 480. thaiyal.loan@ibl
loans|1|easy-approval-loan-tn.example
loans|1|udhaar-app-apk.example
loans|0|The bank manager explained the car loan patiently for one hour
loans|0|Gold rate is up, so my jewel loan got renewed easily
loans|0|Vaigai Credit Society, Theni. Loans for members, office opens at 10. 90000 64051
loans|0|Debate topic for tomorrow: should farm loans be waived?
loans|0|வங்கிக் கடன் முகாம் நாளை, நகராட்சி மண்டபம், நாமக்கல்
loans|0|My neighbour paid a loan agent and he vanished. Police complaint given
loans|0|Two wheeler loan documents list, please? I am going to the showroom on Friday
loans|0|Auditor here. I explain loan papers to small shops, first meeting is free. 90000 64052
loans|0|student-loan-stories.example
loans|0|Kurinji Finance never sends anyone to your house for cash
jobs|1|Rate hotels from your sofa, 40 minutes a day, 2,500 in hand. Telegram @hotel_star_madurai
jobs|1|Forest guard post, certificate from 8th is enough, sir will arrange. 3 lakhs. 90000 64101
jobs|1|கப்பல் வேலை, மாதம் 1 லட்சம். மருத்துவ பரிசோதனைக்கு 2,200 அனுப்பவும். kappal.velai@okicici
jobs|1|Accenture bulk hiring for any degree. Block your seat at accenture-bulk-seat.example
jobs|1|Copy three lines, paste three lines, 900 every night. WhatsApp 90000 64102
jobs|1|Dubai cleaner job, ticket free, only the visa stamping 9,000. dubai.visa.stamp@ybl
jobs|1|Your number was picked for a part time job by our HR. Reply yes on 90000 64103 for 1,800 per day
jobs|1|Mobile phone velai. Status podunga, oru view ku 5 rupees. t.me/status_kaasu
jobs|1|Cambodia casino support, food and room free, 80,000, leave this week. 90000 64104
jobs|1|Mushroom growing from home, we buy everything back. Training kit 3,999, kaalan.kit@paytm
jobs|1|daily-cash-typing-work.example
jobs|1|infosys-offer-letter-verify.example
jobs|0|Night watchman needed for a school in Karur, retired men welcome. 90000 64151
jobs|0|First salary! Bought a saree for amma
jobs|0|Spoken English class for job seekers, evening batch, Pollachi. 90000 64152
jobs|0|Need an electrician for two days in Avadi, will pay well
jobs|0|My interview is on the same day as the wedding, what do I do?
jobs|0|Textile unit in Karur, 20 women for checking work, bus comes to your street. 90000 64153
jobs|0|வேலைவாய்ப்பு அலுவலகத்தில் பதிவு புதுப்பித்தேன், கூட்டம் அதிகம்
jobs|0|How long does TNPSC take to publish the answer key?
jobs|0|office-chairs-for-work.example
jobs|0|We are a bakery in Ooty and we need a helper who likes early mornings. 90000 64154
shopping|1|PS5 at 7,500, uncle brought it from Dubai, two pieces left. pay to dubai.uncle@okaxis
shopping|1|Courier office here. Your box has a banned item, talk to the officer at 90000 64201 and settle it
shopping|1|Refund of 2,340 is ready, open the UPI app and press approve. 90000 64202
shopping|1|உங்கள் எண்ணுக்கு 10 கிராம் தங்கம் விழுந்துள்ளது. பெற 90000 64203 அழைக்கவும்
shopping|1|Nykaa one rupee sale, see nykaa-one-rupee.example
shopping|1|Myntra support 90000 64204. Install the help app and your return is done
shopping|1|Branded shoes, first copy, 499, stock ends tonight, full amount first. shoe.adda@paytm
shopping|1|Customs officer friend, imported watches at one tenth. customs-friend-watches.example
shopping|1|Your Blue Dart packet needs a house number. Correct it with a 10 rupee payment at bluedart-address-fix.example
shopping|1|Puppies free to a good home, pay only for the flight cage, 2,800, naai.kutti@ibl
shopping|1|flipkart-big-diwali-gift.example
shopping|1|lucky-spin-iphone-win.example
shopping|0|Mango season over, last 20 boxes at our farm in Krishnagiri. 90000 64251
shopping|0|This online shop sent a blue saree when I ordered green, and they replaced it
shopping|0|Garage sale in Besant Nagar on Sunday, books and toys, come early
shopping|0|Handmade soap, 80 rupees a bar, delivery inside Kovai. 90000 64252
shopping|0|Flat 15% off on steel vessels, Kumbakonam, till Thai Pongal. 90000 64253
shopping|0|Courier strike today, my parcel is stuck in Salem
shopping|0|என் ஆர்டர் இன்னும் வரவில்லை, வாடிக்கையாளர் சேவை நன்றாக பேசினார்கள்
shopping|0|Selling my piano, moving to a smaller flat, 38,000, Mylapore. 90000 64254
shopping|0|old-books-store-triplicane.example
shopping|0|Do not trust any shop that has only a phone number, says my grandmother
bills|1|Your meter is marked for removal. Talk to the junior engineer on 90000 64301 before 8
bills|1|Tax officer note: extra tax you paid will come back after you fill tax-money-return.example
bills|1|Your car crossed a toll without paying, 340 due, pay at toll-due-india.example
bills|1|முதியோர் உதவித்தொகை உயர்த்தப்பட்டது. உங்கள் கணக்கை puthiya-thogai.example இல் உறுதி செய்யவும்
bills|1|Aadhaar will be cancelled in 24 hours, speak to the UIDAI desk 90000 64302
bills|1|Government gives 6,000 for a new gas stove, form charge 199, aduppu.form@ybl
bills|1|Water board: connection cut at noon. Bill team 90000 64303
bills|1|Your vehicle insurance and licence are blacklisted, clear it with Parivahan at parivahan-clear-fast.example
bills|1|PM scholarship 25,000 for class 12, submit marks and bank book at pm-scholar-money.example
bills|1|EB arrears 1,240. Google Pay to eb.arrears.tn@okaxis or no current from tomorrow
bills|1|itr-refund-status-update.example
bills|1|kisan-money-claim-now.example
bills|0|Current came back after six hours, the whole street cheered
bills|0|Ward member says the new water connection forms are at the office
bills|0|Tax seminar for traders, Sivakasi, 5 pm, tea included. 90000 64351
bills|0|My grandmother gets her pension at the post office every month
bills|0|Road tax for a new scooter in Tamil Nadu, how much is it?
bills|0|மின் கட்டணம் இந்த முறை அதிகம், மீட்டரை சரிபார்க்க சொன்னேன்
bills|0|We repair EB meters boards and wiring in Tambaram. 90000 64352
bills|0|Got my driving licence today at the first try!
bills|0|solar-science-club-trichy.example
bills|0|The scheme for free school breakfast is a good one
'''
def rows(text): return [(c,bool(int(s)),t) for c,s,t in (l.split('|',2) for l in text.strip().splitlines())]
FIRST,SECOND,LATER=(rows(t) if t else [] for t in (FIRST,SECOND,LATER))
