import React, { useState } from 'react';
import { BookOpen, Check, Copy, ExternalLink, ShieldCheck, X } from 'lucide-react';
import { RECOMMENDED_STORAGE_RULES } from '../services/firebaseStorageService';

interface FirebaseGuideModalProps {
  open: boolean;
  onClose: () => void;
}

export const FirebaseGuideModal: React.FC<FirebaseGuideModalProps> = ({ open, onClose }) => {
  const [copiedRules, setCopiedRules] = useState(false);

  if (!open) return null;

  const handleCopyRules = async () => {
    try {
      await navigator.clipboard.writeText(RECOMMENDED_STORAGE_RULES);
      setCopiedRules(true);
      setTimeout(() => setCopiedRules(false), 2000);
    } catch {
      // ignore clipboard failure
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-surface-container border border-outline-variant/60 shadow-2xl p-6 flex flex-col gap-5">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/15 text-primary flex items-center justify-center">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-headline text-headline-sm font-semibold text-on-surface">
                How to Connect Your Own Firebase Storage (with Gmail)
              </h2>
              <p className="text-body-sm text-on-surface-variant">
                Free 2-minute setup so your vehicle photos, manuals &amp; backups live in your own Google/Firebase account.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-surface-container-high text-on-surface-variant"
            aria-label="Close guide"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="rounded-xl bg-primary/10 border border-primary/30 p-3.5 flex flex-wrap items-center justify-between gap-3">
          <span className="text-body-sm text-on-surface">
            Start by opening the official Firebase Console with your Gmail account:
          </span>
          <a
            href="https://console.firebase.google.com/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary-container text-surface-container-lowest font-label text-label-sm font-medium hover:opacity-90"
          >
            Open Firebase Console
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>

        <ol className="flex flex-col gap-4 text-body-sm text-on-surface">
          <li className="rounded-xl bg-surface-container-lowest border border-outline-variant/50 p-4 flex flex-col gap-1.5">
            <span className="font-label text-label-md font-semibold text-primary">
              Step 1 — Create a Free Firebase Project
            </span>
            <p className="text-on-surface-variant leading-relaxed">
              Sign in to <code className="text-on-surface">console.firebase.google.com</code> with your{' '}
              <strong>Gmail account</strong>. Click <strong>Create a project</strong> (e.g.{' '}
              <code className="text-on-surface">mototrack-personal</code>). You can disable Google Analytics for faster setup, then click <strong>Create project</strong>.
            </p>
          </li>

          <li className="rounded-xl bg-surface-container-lowest border border-outline-variant/50 p-4 flex flex-col gap-1.5">
            <span className="font-label text-label-md font-semibold text-primary">
              Step 2 — Attach Gmail via Google Sign-In
            </span>
            <p className="text-on-surface-variant leading-relaxed">
              In the left sidebar, go to <strong>Build → Authentication → Get started</strong>. Under{' '}
              <strong>Sign-in method</strong>, select <strong>Google</strong>, toggle <strong>Enable</strong>, pick your support email, and click <strong>Save</strong>.
              <br />
              <em>Tip:</em> Under <strong>Authentication → Settings → Authorized domains</strong>, make sure the domain you open MotoTrack from (e.g. <code className="text-on-surface">{window.location.hostname}</code>) is listed.
            </p>
          </li>

          <li className="rounded-xl bg-surface-container-lowest border border-outline-variant/50 p-4 flex flex-col gap-2">
            <span className="font-label text-label-md font-semibold text-primary">
              Step 3 — Enable Firebase Storage &amp; Set Private Rules
            </span>
            <p className="text-on-surface-variant leading-relaxed">
              In the left sidebar, go to <strong>Build → Storage → Get started</strong> and finish the bucket wizard.
              Then open the <strong>Rules</strong> tab, replace the rules with this snippet so <strong>only your Gmail account</strong> can access your files, and click <strong>Publish</strong>:
            </p>
            <div className="relative rounded-xl bg-surface-container p-3 border border-outline-variant/40">
              <pre className="text-xs font-mono text-on-surface overflow-x-auto leading-relaxed">
                {RECOMMENDED_STORAGE_RULES}
              </pre>
              <button
                type="button"
                onClick={handleCopyRules}
                className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-container-high border border-outline-variant/60 text-label-sm font-medium text-on-surface hover:opacity-90"
              >
                {copiedRules ? <Check className="w-3.5 h-3.5 text-secondary" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedRules ? 'Copied Rules!' : 'Copy Storage Rules'}
              </button>
            </div>
          </li>

          <li className="rounded-xl bg-surface-container-lowest border border-outline-variant/50 p-4 flex flex-col gap-1.5">
            <span className="font-label text-label-md font-semibold text-primary">
              Step 4 — Register Web App &amp; Copy firebaseConfig
            </span>
            <p className="text-on-surface-variant leading-relaxed">
              Click the <strong>Gear icon (Project settings)</strong> → scroll to <strong>Your apps</strong> → click the{' '}
              <strong>Web (&lt;/&gt;)</strong> icon → enter nickname <code className="text-on-surface">MotoTrack</code> → click <strong>Register app</strong>.
              Copy the entire <code className="text-on-surface">const firebaseConfig = &#123; ... &#125;;</code> block.
            </p>
          </li>

          <li className="rounded-xl bg-surface-container-lowest border border-outline-variant/50 p-4 flex flex-col gap-1.5">
            <span className="font-label text-label-md font-semibold text-primary">
              Step 5 — Paste Config in MotoTrack &amp; Attach Gmail
            </span>
            <p className="text-on-surface-variant leading-relaxed">
              Back in MotoTrack <strong>Settings → Cloud Storage &amp; Firebase</strong>, select{' '}
              <strong>My Own Firebase (BYO)</strong>, paste the config into the <strong>Smart Config Paste</strong> box, and click{' '}
              <strong>Save &amp; Sign In with Gmail</strong>. MotoTrack will attach your Gmail account directly to your Firebase Storage!
            </p>
          </li>
        </ol>

        <div className="rounded-xl bg-surface-container-high/70 border border-outline-variant/40 p-3.5 flex items-start gap-2.5 text-body-xs text-on-surface-variant">
          <ShieldCheck className="w-4 h-4 text-secondary shrink-0 mt-0.5" />
          <span>
            <strong>Privacy Note:</strong> Your Firebase config is stored only in your browser&apos;s local storage, and your files are uploaded directly from your browser to your Firebase Storage bucket under <code className="text-on-surface">users/&lt;your-gmail-uid&gt;/mototrack/</code>.
          </span>
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-primary-container text-surface-container-lowest font-label text-label-md font-medium hover:opacity-90"
          >
            Got It
          </button>
        </div>
      </div>
    </div>
  );
};
