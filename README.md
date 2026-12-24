# লিংকপাল্স মিনি (LinkPulse Mini)

বাংলা লিংক অ্যানালিটিক্স, রিডাইরেক্ট টেলিমেট্রি ও শেয়ার ট্র্যাকিং ড্যাশবোর্ড — **React + Vite + Tailwind CSS + Recharts + Firebase Firestore**।

## গিটহাবের মাধ্যমে ভার্সেলে (Vercel) ডিপ্লয় করার ধাপ

1. **GitHub রিপোজিটরিতে পুশ করুন**
   - AI Studio-এর GitHub প্যানেল থেকে প্রজেক্টটি আপনার GitHub রিপোজিটরিতে সিঙ্ক/পুশ করুন।

2. **Vercel-এ ইমপোর্ট করুন**
   - [Vercel](https://vercel.com/new) ওপেন করে আপনার GitHub রিপোজিটরি সিলেক্ট করুন।
   - `vercel.json` স্বয়ংক্রিয়ভাবে নিচের সেটিংসগুলো প্রয়োগ করবে:
     - Framework Preset: `Vite`
     - Build Command: `npm run build`
     - Output Directory: `dist`
     - পাবলিক `/r/:slug` রিডাইরেক্ট: `/api/r/[slug].ts` সার্ভারলেস ফাংশন
     - শেয়ার ওয়েবহুক: `/api/shares/webhook.ts` সার্ভারলেস ফাংশন

3. **এনভায়রনমেন্ট ভ্যারিয়েবল সেট করুন (Vercel → Settings → Environment Variables)**
   - `VISITOR_HASH_SALT`: যেকোনো র্যান্ডম গোপন স্ট্রিং (ভিজিটর হ্যাশ নিরাপদ রাখতে; কাঁচা IP কোথাও সংরক্ষণ হয় না)।
   - ঐচ্ছিক (অন্য Firebase প্রজেক্ট ব্যবহার করলে):
     - `FIREBASE_PROJECT_ID`
     - `FIREBASE_API_KEY`
     - `FIREBASE_DATABASE_ID`

4. **অত্যন্ত জরুরি — Firebase Authorized Domains যুক্ত করুন**
   - ডিপ্লয়ের পর আপনার Vercel ডোমেইনটি (যেমন `your-app.vercel.app`) নিচের জায়গায় যোগ করুন:
     - **Firebase Console → Authentication → Settings → Authorized domains → Add domain**
   - এটি না করলে Vercel ডোমেইনে Google সাইন-ইন কাজ করবে না।

5. **অ্যাডমিন জিমেইল**
   - বর্তমান `firestore.rules` অনুযায়ী যাচাইকৃত অ্যাডমিন ইমেইল: `tayebkjl@gmail.com`।
   - ডিপ্লয়ের পর এই জিমেইল দিয়ে Google সাইন-ইন করলেই ড্যাশবোর্ডে প্রবেশ করতে পারবেন।

## লোকাল ডেভেলপমেন্ট

```bash
npm install
npm run dev
```

## রুট তালিকা

- `/` — অ্যাডমিন ড্যাশবোর্ড (Google সাইন-ইন সুরক্ষিত)
- `/r/:slug` — পাবলিক HTTP 302 রিডাইরেক্ট ও ভিজিট টেলিমেট্রি
- `/api/health` — সার্ভার হেলথ চেক
- `/api/shares/webhook` — অ্যাডমিন Firebase ID Token দ্বারা সুরক্ষিত শেয়ার লগ ওয়েবহুক (`POST`)
