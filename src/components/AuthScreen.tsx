import { useState } from 'react';
import { signInWithPopup, signOut } from 'firebase/auth';
import { ShieldCheck, LogOut, AlertCircle } from 'lucide-react';
import { auth, googleProvider, PRIMARY_ADMIN_EMAIL } from '../lib/firebase';
import { BrandMark } from './BrandMark';

interface AuthScreenProps {
  signedInEmail: string | null;
  accessDenied: boolean;
}

export function AuthScreen({ signedInEmail, accessDenied }: AuthScreenProps) {
  const [signingIn, setSigningIn] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleGoogleSignIn() {
    setError(null);
    setSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code =
        err && typeof err === 'object' && 'code' in err
          ? String((err as { code: unknown }).code)
          : '';
      if (code === 'auth/popup-closed-by-user') {
        setError('সাইন-ইন উইন্ডো বন্ধ করা হয়েছে। আবার চেষ্টা করুন।');
      } else if (code === 'auth/popup-blocked') {
        setError('ব্রাউজার পপআপ ব্লক করেছে। পপআপ অনুমতি দিয়ে আবার চেষ্টা করুন।');
      } else {
        setError('Google সাইন-ইন সম্পন্ন করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।');
      }
    } finally {
      setSigningIn(false);
    }
  }

  async function handleSignOut() {
    setError(null);
    try {
      await signOut(auth);
    } catch {
      setError('সাইন-আউট করা যায়নি।');
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <div className="flex-1 flex items-center justify-center px-4 py-10 sm:px-6 lg:px-8">
        <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left editorial column */}
          <div className="lg:col-span-6 space-y-6">
            <div className="flex items-center gap-3">
              <BrandMark size={36} />
              <span className="text-2xl font-bold tracking-tight text-slate-900">
                লিংকপাল্স মিনি
              </span>
            </div>

            <div className="space-y-3">
              <h1 className="text-3xl sm:text-4xl font-bold text-slate-900 leading-tight [text-wrap:balance]">
                প্রতিটি শর্ট লিংকের বাস্তব ভিজিট ও শেয়ার অ্যানালিটিক্স
              </h1>
              <p className="text-base text-slate-600 leading-relaxed max-w-[54ch]">
                Firebase Firestore ডেটাবেজ এবং Google সাইন-ইন দিয়ে সুরক্ষিত বাংলা
                লিংক ট্র্যাকিং ড্যাশবোর্ড।
              </p>
            </div>

            <div className="pt-2 space-y-3 border-t border-slate-200 text-sm text-slate-700">
              <div className="flex items-start gap-3">
                <span className="font-mono text-xs text-teal-700 mt-0.5 tabular-nums shrink-0">
                  /r/:slug
                </span>
                <span>
                  পাবলিক রিডাইরেক্ট রুট সব সময় খোলা থাকে; ড্যাশবোর্ড শুধুমাত্র
                  অনুমোদিত অ্যাডমিন জিমেইল দিয়ে খোলে।
                </span>
              </div>
              <div className="flex items-start gap-3">
                <span className="font-mono text-xs text-teal-700 mt-0.5 shrink-0">
                  Firestore
                </span>
                <span>
                  লিংক, ভিজিট টেলিমেট্রি ও শেয়ার ইভেন্ট সরাসরি Cloud Firestore-এ
                  নিরাপদে সংরক্ষিত থাকে।
                </span>
              </div>
              <div className="flex items-start gap-3">
                <span className="font-mono text-xs text-teal-700 mt-0.5 shrink-0">
                  HMAC
                </span>
                <span>
                  কোনো কাঁচা IP সংরক্ষণ করা হয় না—সল্টেড হ্যাশের মাধ্যমে ইউনিক ভিজিটর
                  গণনা করা হয়।
                </span>
              </div>
            </div>
          </div>

          {/* Right auth card */}
          <div className="lg:col-span-6">
            <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-5">
              {accessDenied && signedInEmail ? (
                <>
                  <div className="flex items-center gap-2.5 text-red-700">
                    <AlertCircle className="w-5 h-5 shrink-0" />
                    <h2 className="text-xl font-bold text-slate-900">
                      অ্যাডমিন অনুমোদন নেই
                    </h2>
                  </div>

                  <p className="text-sm text-slate-600 leading-relaxed">
                    আপনি{' '}
                    <span className="font-mono font-medium text-slate-900">
                      {signedInEmail}
                    </span>{' '}
                    অ্যাকাউন্ট দিয়ে সাইন-ইন করেছেন, কিন্তু এই জিমেইল আইডিটি অ্যাডমিন
                    হিসেবে নিযুক্ত নয়।
                  </p>

                  <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-600 leading-relaxed">
                    অনুমোদিত অ্যাডমিন জিমেইল:{' '}
                    <span className="font-mono font-semibold text-slate-900">
                      {PRIMARY_ADMIN_EMAIL}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="w-full h-11 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>অন্য অ্যাকাউন্ট দিয়ে সাইন-ইন করুন</span>
                  </button>
                </>
              ) : (
                <>
                  <div className="flex items-center gap-2.5 text-slate-900">
                    <ShieldCheck className="w-5 h-5 text-teal-700 shrink-0" />
                    <h2 className="text-xl font-bold">
                      Google দিয়ে অ্যাডমিন প্রবেশ
                    </h2>
                  </div>

                  <p className="text-sm text-slate-600 leading-relaxed">
                    ড্যাশবোর্ডে প্রবেশ, লিংক তৈরি ও রিপোর্ট দেখতে আপনার অনুমোদিত
                    জিমেইল অ্যাকাউন্ট দিয়ে সাইন-ইন করুন।
                  </p>

                  <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-600">
                    নিযুক্ত অ্যাডমিন:{' '}
                    <span className="font-mono font-semibold text-slate-900">
                      {PRIMARY_ADMIN_EMAIL}
                    </span>
                  </div>

                  {error && (
                    <div
                      role="alert"
                      className="px-3.5 py-2.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800"
                    >
                      {error}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={handleGoogleSignIn}
                    disabled={signingIn}
                    className="w-full h-11 px-4 rounded-lg bg-white hover:bg-slate-50 disabled:opacity-60 border border-slate-300 text-slate-900 text-sm font-semibold flex items-center justify-center gap-3 transition-colors"
                  >
                    <svg
                      width="18"
                      height="18"
                      viewBox="0 0 24 24"
                      aria-hidden="true"
                      className="shrink-0"
                    >
                      <path
                        fill="#4285F4"
                        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
                      />
                    </svg>
                    <span>
                      {signingIn ? 'সাইন-ইন হচ্ছে...' : 'Google দিয়ে সাইন-ইন করুন'}
                    </span>
                  </button>
                </>
              )}

              <p className="text-xs text-slate-500 leading-relaxed pt-1">
                সকল ডেটাবেজ পড়ার ও লেখার অনুমতি Firestore Security Rules দ্বারা
                সার্ভার পর্যায়ে যাচাই করা হয়।
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
