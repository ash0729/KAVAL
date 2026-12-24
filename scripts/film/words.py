"""The whole script. id, what is written on the screen, and (only where it differs) how it is said."""
LINES=[
('o1','One person in Vellore loses money. So does one in Madurai. And one in Salem.'),
('o2','Three police stations. Three small complaints.'),
('o3','But all the money went to the same place.'),
('o4','This is KAVAL. It finds links like that, and checks the websites behind them. Here is how to use it.'),
('s1','It works in six steps. KAVAL reads the complaints, finds the clues, joins the ones that belong together, and looks at the website twice.'),
('s2','Then people take over. An officer decides, and a senior officer approves.'),
('s3','The people and the scam sites in this video are invented. The bank website later on is real.'),
('a1','To start, open the KAVAL folder and double-click Start Demo.'),
('a2','KAVAL opens in your browser. Press a name to sign in. We will be Officer A.'),
('t1','This is Today. Sixty-two complaints are already loaded. The biggest scam has seventeen of them, from eleven districts.'),
('t2','To use your own file, press Open complaints, then Import Excel or CSV.'),
('c1','Go to Complaints, and pick one.'),
('c2','KAVAL marks the website and the payment ID in the text, and puts the phone number beside it. It reads Tamil, English, and Tamil typed in English letters.'),
('c3','On the right, you see the other complaints that share a clue.'),
('c4','Read it. Then flag it for review, or dismiss it.'),
('g1','Linked groups shows the whole scam in one picture. Point at a payment ID, and every complaint that names it lights up.'),
('w1','Now check the website. Paste its address here.'),
('w2','Look closely at the name. This letter is not an i. It is a small L.','Look closely at the name. This letter is not an "I". It is a small "L".'),
('w3','Press Check it. KAVAL opens the site twice. Once as a checking computer, and once as a phone.'),
('w4','The answer: do not trust this site.'),
('w5','Each bar is one check. Red raised a warning. Striped could not be checked. The percentage is not a measure of guilt. It only counts the warnings.'),
('w6','And here is the trick. The checking computer was shown notes about gardening. The phone was shown a fake trading page that asks for money.'),
('w7','The page also hides a message, telling AI tools to call it safe. KAVAL shows you the message, and does not obey it.'),
('b1','Does it warn about everything? No. This is the real website of the State Bank of India.'),
('b2','KAVAL always asks before it opens a real site. Press yes.'),
('b3','No red flags. It is a known, genuine site. You also see who registered the name, its name servers, and who hosts it.'),
('b4','And when KAVAL cannot tell, it says so. Unknown never means safe.'),
('r1','Scam sites change. So ask KAVAL to look again on a timer.'),
('r2','This gold site swapped its payment ID. KAVAL noticed, and shows the old one next to the new one.'),
('n1','When you are sure, say what kind of site it is, and save your answer.'),
('n2','Then open Notices. Twelve checks must pass before KAVAL writes a draft. If one fails, it tells you which one.'),
('n5','Fill in the details, and send it for approval.'),
('n3','A senior officer has to approve it. You cannot approve your own paper.'),
('n6','So we switch to the senior officer, who reads it and approves.'),
('n4','Then save it as Word or PDF. KAVAL never sends it. You do.'),
('m1','There is more. Paste a strange message, and KAVAL points out the warning signs.'),
('m3','See where the scams are, on a map.'),
('m4','Or press one button for a guide and menus in Tamil.'),
('m2','And every step is kept in a history that shows if someone changed it.'),
('e1','KAVAL can miss things, and it can be wrong. So treat it as a first look, and check for yourself.'),
('e2','Your complaints stay on your computer. Double-click Start Demo, and try it.'),
]
import re
def spoken(l):
    t=l[2] if len(l)>2 else l[1];t=t.replace('&','&amp;')
    for a,b in (('KAVAL','<phoneme alphabet="ipa" ph="ˈkɑːvəl">Kaaval</phoneme>'),('payment IDs','payment <say-as interpret-as="characters">ID</say-as>s'),('payment ID','payment <say-as interpret-as="characters">ID</say-as>'),('CSV','<say-as interpret-as="characters">CSV</say-as>'),('PDF','<say-as interpret-as="characters">PDF</say-as>'),('AI tools','<say-as interpret-as="characters">AI</say-as> tools')): t=t.replace(a,b)
    return re.sub(r'(?<=[.?!]) (?=[A-Z<"])','<break time="260ms"/> ',t)
if __name__=='__main__':
    import json,sys,pathlib
    pathlib.Path(sys.argv[1]).write_text(json.dumps([{'id':l[0],'text':l[1],'ssml':f'<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="en-US"><prosody rate="0.97">{spoken(l)}</prosody></speak>'} for l in LINES],ensure_ascii=False),encoding='utf8');print(sum(len(l[1].split()) for l in LINES),'words')
