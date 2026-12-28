import { useState } from 'react';
import { Copy, Check, Share2, Users } from 'lucide-react';
import type { PublicAppConfig, ReferralRecord, UserProfile } from '../types';
import type { Translations } from '../lib/i18n';
import { formatPoints } from '../lib/rewardsRules';

interface ReferralsViewProps {
  user: UserProfile;
  config: PublicAppConfig;
  referrals: ReferralRecord[];
  t: Translations;
}

export function ReferralsView({ user, config, referrals, t }: ReferralsViewProps) {
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);

  const totalEarned = referrals.reduce((sum, r) => sum + r.bonusPoints, 0);
  const inviteLink =
    typeof window !== 'undefined'
      ? `${window.location.origin}/?ref=${encodeURIComponent(user.referralCode)}`
      : `/?ref=${encodeURIComponent(user.referralCode)}`;
  const shareText = `${t.shareMessageTemplate.replace('{code}', user.referralCode)} ${inviteLink}`;
  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(shareText)}`;

  async function handleCopy(text: string, which: 'code' | 'link' | 'share') {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    if (which === 'code') {
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 2000);
    } else if (which === 'link') {
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } else {
      setCopiedShare(true);
      window.setTimeout(() => setCopiedShare(false), 2000);
    }
  }

  async function handleShare() {
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: t.appName,
          text: shareText,
          url: inviteLink,
        });
        return;
      } catch {
        // Fallback to copying share message if cancelled or unsupported
      }
    }
    await handleCopy(shareText, 'share');
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F2F7F4]">{t.referralsTitle}</h1>
        <p className="text-sm text-[#9AB0A3] mt-1">{t.referralsSubtitle}</p>
      </div>

      {/* Referral code highlight */}
      <section className="rounded-3xl bg-[#0D1411] border border-emerald-500/25 p-6 sm:p-8 space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <p className="text-xs font-medium text-[#9AB0A3]">{t.yourReferralCode}</p>
            <p dir="ltr" className="font-mono font-bold text-3xl sm:text-4xl text-emerald-400 tracking-wider select-all text-start">
              {user.referralCode}
            </p>
            <p className="text-xs text-[#9AB0A3]">
              {t.referralBonusPerFriend}:{' '}
              <span className="text-[#F2F7F4] font-semibold tabular-nums">
                +{config.referralBonusPoints} {t.pointsLabel}
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => handleCopy(user.referralCode, 'code')}
              className="min-h-[44px] px-5 rounded-xl bg-[#10B981] hover:bg-[#0EA472] text-[#04140D] font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
            >
              {copiedCode ? <Check className="w-4 h-4" aria-hidden="true" /> : <Copy className="w-4 h-4" aria-hidden="true" />}
              <span>{copiedCode ? t.copied : t.copyCode}</span>
            </button>
            <button
              type="button"
              onClick={handleShare}
              className="min-h-[44px] px-4 rounded-xl bg-[#121C17] hover:bg-white/10 border border-white/12 text-[#F2F7F4] font-semibold text-sm inline-flex items-center gap-2 cursor-pointer"
            >
              {copiedShare ? <Check className="w-4 h-4 text-emerald-400" aria-hidden="true" /> : <Share2 className="w-4 h-4" aria-hidden="true" />}
              <span>{copiedShare ? t.copied : t.shareInvite}</span>
            </button>
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[44px] px-4 rounded-xl bg-emerald-950/60 hover:bg-emerald-900/60 border border-emerald-500/30 text-emerald-300 font-semibold text-sm inline-flex items-center gap-2"
            >
              <span>{t.shareWhatsApp}</span>
            </a>
          </div>
        </div>

        {/* Direct shareable link */}
        <div className="pt-5 border-t border-white/8 flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="flex-1 min-w-0">
            <p className="text-[11px] font-medium text-[#8BA295] mb-1">{t.yourInviteLink}</p>
            <p dir="ltr" className="text-xs font-mono text-[#C4D3CB] bg-[#070B09] border border-white/10 rounded-xl px-3.5 py-2.5 truncate text-start">
              {inviteLink}
            </p>
          </div>
          <button
            type="button"
            onClick={() => handleCopy(inviteLink, 'link')}
            className="min-h-[40px] sm:mt-4 px-4 rounded-xl bg-white/8 hover:bg-white/14 text-xs font-semibold text-[#F2F7F4] inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" /> : <Copy className="w-3.5 h-3.5" aria-hidden="true" />}
            <span>{copiedLink ? t.copied : t.copyLink}</span>
          </button>
        </div>
      </section>

      {/* Metrics row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="rounded-2xl bg-[#0D1411] border border-white/8 p-5">
          <p className="text-xs text-[#9AB0A3]">{t.totalInvited}</p>
          <p className="font-display font-bold text-3xl text-[#F2F7F4] tabular-nums mt-1.5">
            {referrals.length}
          </p>
        </div>
        <div className="rounded-2xl bg-[#0D1411] border border-white/8 p-5">
          <p className="text-xs text-[#9AB0A3]">{t.totalEarnedReferrals}</p>
          <p className="font-display font-bold text-3xl text-emerald-400 tabular-nums mt-1.5">
            {formatPoints(totalEarned)} <span className="text-sm font-medium text-[#9AB0A3]">{t.pointsLabel}</span>
          </p>
        </div>
      </div>

      {/* How it works + real referred list */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-5 rounded-3xl bg-[#0D1411] border border-white/8 p-6 space-y-4">
          <h2 className="font-display font-bold text-lg text-[#F2F7F4]">{t.howReferralsWork}</h2>
          <ol className="space-y-3.5 text-sm text-[#C4D3CB]">
            <li className="flex items-start gap-3">
              <span className="font-mono text-xs font-bold text-emerald-400 pt-0.5 tabular-nums">01</span>
              <span className="leading-relaxed">{t.referralStep1}</span>
            </li>
            <li className="flex items-start gap-3">
              <span className="font-mono text-xs font-bold text-emerald-400 pt-0.5 tabular-nums">02</span>
              <span className="leading-relaxed">{t.referralStep2}</span>
            </li>
            <li className="flex items-start gap-3">
              <span className="font-mono text-xs font-bold text-emerald-400 pt-0.5 tabular-nums">03</span>
              <span className="leading-relaxed">{t.referralStep3}</span>
            </li>
          </ol>
        </section>

        <section className="lg:col-span-7 rounded-3xl bg-[#0D1411] border border-white/8 p-6">
          <h2 className="font-display font-bold text-lg text-[#F2F7F4] mb-4">{t.invitedFriendsList}</h2>
          {referrals.length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <Users className="w-8 h-8 text-[#5F7568] mx-auto" aria-hidden="true" />
              <p className="text-xs text-[#9AB0A3] max-w-sm mx-auto leading-relaxed">
                {t.noReferralsYet}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-white/8">
              {referrals.map((ref) => (
                <div key={ref.id} className="py-3.5 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#F2F7F4] truncate">{ref.referredUserName}</p>
                    <p className="text-xs text-[#8BA295] tabular-nums mt-0.5">
                      {new Date(ref.joinedAt).toLocaleDateString()}
                    </p>
                  </div>
                  <span className="text-sm font-bold text-emerald-400 tabular-nums shrink-0">
                    +{ref.bonusPoints} {t.pointsLabel}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
