'use client';

import { motion } from 'motion/react';
import { Check, Download, Minus, X } from 'lucide-react';
import { useState } from 'react';
import { Card, Disclosure, Skeleton } from '@/components/ui';
import { useAdmin } from '@/lib/api';

type Verdict = 'pass' | 'fail' | 'not_applicable';

interface SignedPack {
  pack: {
    generated_at: string;
    verdict: { signatures_valid: Verdict; cart_unchanged: Verdict; within_mandate_limits: Verdict; shopper_authorised: Verdict };
    narrative: string[];
    order: { id: string };
  };
  signature: { kid: string };
}

const ROWS: { key: keyof SignedPack['pack']['verdict']; label: string; pass: string; fail: string; na: string }[] = [
  { key: 'signatures_valid', label: 'Signatures', pass: 'Valid against our public key', fail: 'A signature did not verify', na: 'Nothing was signed' },
  { key: 'cart_unchanged', label: 'Cart', pass: 'Unchanged since it was approved', fail: 'Changed after approval', na: '—' },
  { key: 'within_mandate_limits', label: 'Limits', pass: 'Inside the shopper’s spending rule', fail: 'Outside the shopper’s rule', na: 'No spending rule was given' },
  { key: 'shopper_authorised', label: 'Consent', pass: 'Shopper authorised this payment', fail: 'Approved by you, not the shopper', na: 'No payment was authorised' },
];

/**
 * One-click dispute evidence: a signed file proving who allowed this order,
 * within which limits, and that the cart never changed.
 */
export function EvidencePanel({ orderId }: { orderId: string }) {
  const { data, error } = useAdmin<SignedPack>(`/orders/${orderId}/evidence`);
  const [saved, setSaved] = useState(false);

  const download = () => {
    if (!data) return;
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `evidence-${data.pack.order.id}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setSaved(true);
    setTimeout(() => setSaved(false), 2400);
  };

  return (
    <Card title="Dispute evidence" subtitle="If the shopper ever says “I didn’t buy this”, send this file to the bank.">
      {error ? (
        <p className="small muted">Couldn’t build the evidence pack: {error.message}</p>
      ) : !data ? (
        <Skeleton rows={4} />
      ) : (
        <div className="evidence">
          <ul className="evidence-checks">
            {ROWS.map((r, i) => {
              const v = data.pack.verdict[r.key];
              const Icon = v === 'pass' ? Check : v === 'fail' ? X : Minus;
              return (
                <motion.li key={r.key} className={`ev-${v}`} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.08 * i }}>
                  <span className="ev-icon">
                    <Icon size={13} strokeWidth={3} />
                  </span>
                  <span className="ev-label">{r.label}</span>
                  <span className="ev-text">{v === 'pass' ? r.pass : v === 'fail' ? r.fail : r.na}</span>
                </motion.li>
              );
            })}
          </ul>
          <button className="btn btn-primary btn-block" onClick={download}>
            {saved ? <Check size={16} /> : <Download size={16} />}
            {saved ? 'Saved' : 'Download evidence'}
          </button>
          <p className="ev-foot">Signed JSON · key {data.signature.kid.slice(0, 10)}… · any edit breaks the signature</p>
          <Disclosure title="What the file says, in plain words">
            <ol className="ev-narrative">
              {data.pack.narrative.map((line, i) => (
                <li key={i}>{line}</li>
              ))}
            </ol>
          </Disclosure>
        </div>
      )}
    </Card>
  );
}
