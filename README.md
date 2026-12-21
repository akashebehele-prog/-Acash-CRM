# ACash Calling CRM — सेटअप (10 मिनिटं)

सगळा डेटा तुमच्या **Google Sheet** मध्ये राहतो. App हे **Google Apps Script** वर चालतं — फ्री, सर्व्हर नको.
एकच लिंक सगळ्या 10 कॉलरच्या मोबाईलवर उघडायची. प्रत्येकजण स्वतःचं नाव + PIN टाकून लॉगिन करतो.

## 1. Google Sheet + Script तयार करा
1. तुमच्या Google account ने https://sheets.new उघडा → नाव द्या `ACash CRM Data`.
2. वरती **Extensions → Apps Script** क्लिक करा.
3. `Code.gs` मधलं सगळं डिलीट करा आणि या फोल्डरमधली **Code.gs** फाईल पेस्ट करा.
4. डावीकडे **+ → HTML** → नाव `Index` (फक्त Index, .html आपोआप लागेल) → **Index.html** मधलं सगळं पेस्ट करा.
5. ⚙️ Project Settings → "Show appsscript.json" चालू करा → `appsscript.json` मध्ये या फोल्डरमधली फाईल पेस्ट करा (time zone Asia/Kolkata).
6. Save (Ctrl+S). वरती function मध्ये **setup** निवडा → **Run ▶** → Google परवानगी मागेल → Allow.
   (Sheet मध्ये Team, Leads, Calls, Reasons, Batches, Settings असे टॅब तयार होतील.)

## 2. App ची लिंक बनवा
1. **Deploy → New deployment** → प्रकार **Web app**.
2. Execute as: **Me** · Who has access: **Anyone**.
3. Deploy → मिळालेली `https://script.google.com/macros/s/.../exec` लिंक कॉपी करा.
4. ही लिंक सगळ्या मोबाईलवर Chrome मध्ये उघडा → ⋮ → **Add to Home screen** (App सारखं आयकॉन येईल).

> कोड बदलला तर: Deploy → Manage deployments → ✏️ → Version: **New version** → Deploy. लिंक तीच राहते.

## 3. पहिलं लॉगिन
- नाव: **Admin**, PIN: **1234** → लगेच Admin → Settings मध्ये PIN बदला.
- Admin → **Team** → प्रत्येक कॉलर ॲड करा (नाव, मोबाईल, 4 अंकी PIN).

## 4. रोजचं काम
| कोण | काय |
|---|---|
| Admin | Admin → Upload → तारीख निवडा → Excel/CSV फाईल किंवा Google Sheet लिंक → नाव/मोबाईल कॉलम तपासा → कोणाला पाठवायचं ते टिक करा → Upload. डेटा सगळ्यांमध्ये बरोबर वाटला जातो. |
| कॉलर | Calling टॅब → 📞 Call → कॉल झाल्यावर कारण निवडा (Link sent, Not picked, Call tomorrow…) → Save |
| कॉलर | Follow-up टॅब → Overdue / Today / Upcoming — वेळ आल्यावर परत कॉल |
| कॉलर | Re-open टॅब → ज्यांनी अकाउंट क्लोज रिक्वेस्ट टाकली ते 2 दिवसांनी इथे येतात |
| सगळे | History → तारीख, कॉलर, कारण, picked/not picked फिल्टर → Export CSV |

## नवीन features
- **Daily target:** Admin → Team → Edit मध्ये प्रत्येकाचा *रोजचा कॉल target* आणि *महिन्याचा account target* टाका (नाही टाकला तर Settings मधला default लागतो). Home वर प्रत्येक कॉलरला progress bar आणि "अजून किती कॉल बाकी, किती follow-up, किती re-open, किती tasks" दिसतं.
- **Accounts opened (track record):** Admin → Accounts → Dhan partner dashboard ची Excel/CSV किंवा Google Sheet अपलोड करा. मोबाईल नंबरवरून तो lead ज्या कॉलरला दिला होता त्याच्या नावावर account जमा होतो. फाईलमध्ये caller/team नावाचा कॉलम असेल तर ते नाव वापरलं जातं. न जुळलेले नंबर "Not matched" मध्ये दिसतात, तिथून हाताने योग्य व्यक्ती निवडा. कॉलरने स्वतः "Account opened" निवडलं तर ते "caller marked" म्हणून येतं, आणि तुमच्या upload नंतर ✔ verified होतं.
- **Team track record:** Home वर (Today / 7 days / This month) — Calls, Picked, Links, Accounts opened, महिन्याचा target, pending काम.
- **WhatsApp library:** Admin → WhatsApp — Broker link, Demo video, Account closing, Group, Course असे अनेक मेसेज + लिंक. कॉलर 💬 WhatsApp दाबतो आणि हवा तो मेसेज निवडतो.
- **📲 WhatsApp report:** Home → Report → Copy किंवा थेट WhatsApp वर पाठवा. Admin ला पूर्ण टीमचा, कॉलरला स्वतःचा रिपोर्ट.
- **Tasks:** Home → + Task. Admin "Everyone" किंवा एका व्यक्तीला task देऊ शकतो; कॉलर स्वतःसाठी task लिहू शकतो.

## कारणं (Reasons)
Admin → Reasons मधून कारणं ॲड / एडिट / डिलीट करा. प्रत्येक कारणासाठी ठरवा:
- **Follow-up after X hours** – lead Follow-up टॅबमध्ये जातो
- **Re-open list after X hours** – lead Re-open टॅबमध्ये जातो (default 48 तास)
- **Converted** – अकाउंट ओपन ✅
- **Closed** – Not interested / wrong number

## Live sync
प्रत्येक मोबाईल दर 20 सेकंदांनी तपासतो — कोणी कॉल अपडेट केला, नवीन डेटा अपलोड केला तर सगळ्यांना आपोआप दिसतो.

## मर्यादा
- Google Sheet जवळपास 50,000+ leads पर्यंत आरामात चालते. त्यापेक्षा जास्त झाल्यावर जुने Leads/Calls दुसऱ्या Sheet मध्ये हलवा.
- Google Sheet लिंकने अपलोड करताना ती Sheet admin च्या Google account ला शेअर असली पाहिजे.

## 📱 Android ॲप (APK)
GitHub स्वतः ॲप बनवतो. `android/` फोल्डरमध्ये बदल झाला की **Actions** टॅबमध्ये build चालतो (3–5 मिनिटं) आणि **Releases** मध्ये `ACash-CRM.apk` येतो.

**नेहमीची download लिंक (नेहमी नवीन version):**
https://github.com/akashebehele-prog/-Acash-CRM/releases/latest/download/ACash-CRM.apk

1. Apps Script deploy करून `.../exec` लिंक मिळवा.
2. GitHub वर `android/app-url.txt` उघडा → ✏️ Edit → ती लिंक पेस्ट करा → Commit. नवीन APK आपोआप बनेल, त्यात लिंक आधीच भरलेली असेल.
   (लिंक न टाकता APK install केला तर ॲप पहिल्यांदा उघडताना लिंक विचारतो.)
3. वरची download लिंक टीमच्या WhatsApp ग्रुपवर पाठवा.
4. प्रत्येक मोबाईलवर: लिंक दाबा → APK download → उघडा → "Install unknown apps" ला Allow → Install.
5. ॲप उघडा → नाव + PIN → पहिल्या कॉलला "Phone calls" परवानगी Allow करा (मग 📞 दाबताच थेट कॉल लागतो).

नवीन version आल्यावर तीच लिंक परत उघडून Install करा — डेटा आणि लॉगिन तसंच राहतं.
ॲपमधून: 📞 थेट कॉल, 💬 WhatsApp उघडतो, Excel अपलोड, CSV Downloads मध्ये सेव्ह, रिपोर्ट WhatsApp वर share.
