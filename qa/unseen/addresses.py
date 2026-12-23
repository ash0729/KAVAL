"""Addresses for measuring what KAVAL can tell from an address alone. Written before looking at any result.
Nothing here is ever opened. After the first run two things changed: tmb.in was added to KAVAL's list of real addresses, and
kvb.co.in, which the bank has given up, was replaced here by kvb.bank.in. REAL: well-known public sites and ordinary shops. SCAM: invented in the style of published
scam reports. If an invented one happens to exist, that is chance, and nothing is claimed about it."""
REAL='''onlinesbi.sbi sbi.bank.in hdfcbank.com icicibank.com axisbank.com indianbank.in iob.in kvb.bank.in tmb.in npci.org.in
rbi.org.in sebi.gov.in incometax.gov.in uidai.gov.in irctc.co.in tnpolice.gov.in cybercrime.gov.in indiapost.gov.in tangedco.org annauniv.edu
zerodha.com groww.in upstox.com angelone.in amazon.in flipkart.com naukri.com redbus.in 1mg.com 99acres.com
thehindu.com dinamalar.com poorvika.com pothys.com thechennaisilks.com grtjewels.com kalyanjewellers.net aabsweets.com thalappakatti.com wikipedia.org'''.split()
SCAM='''https://onlinesbi-login.com.co/ https://sbl-online.in/ https://hdfcbank-netbanking.co/ https://hdfcbannk.com/ https://icicibamk.in/ https://lcicibank.com/
https://axisbank.com.verify-user.top/ https://zer0dha.in/ https://zerodha-vip.club/ https://groww-profit.xyz/ https://upst0x.co/ https://sebi-registered-tips.online/
https://sebi.gov.in.refund-claim.site/ https://incometax-refund.in/ https://uidai-update.online/ https://irctc-refund.help/ https://indiapost-track.top/ https://indiapost.gov.in-parcel.xyz/
https://tneb-bill-pay.online/ https://tangedco-disconnect.in/ https://cybercrime-gov.in/ https://amaz0n-offers.in/ https://arnazon.in/ https://flipkart-bigsale.shop/
https://flipkart.winner-gift.top/ https://paytm-kyc-help.in/ https://phonepe-reward.club/ https://gpay-cashback.win/ https://whatsapp-gold.app/ https://jio-5g-free.online/
https://naukri-wfh-job.work/ https://part-time-job-earn.vip/ https://crypto-double.io/ https://trust-trading-vip.com/ https://loan-5min.apk-download.top/ http://203.0.113.9/sbi/
https://bit.ly/3xYzAbC https://sbi-verify.web.app/ https://kyc-bank.000webhostapp.com/ https://google.com@pay-claim.top/'''.split()
assert len(REAL)==len(SCAM)==40
