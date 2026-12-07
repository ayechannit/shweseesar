import React, { useEffect, useState } from 'react';

// Full-screen "please wait" layer shown while a save request is running.
// It blocks every click underneath (including Cancel / Close) so a transaction
// cannot be abandoned half-way or submitted twice.
const STILL_SAVING_AFTER_MS = 10000;

export default function SavingOverlay({ show, message = 'Saving, please wait...' }) {
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    if (!show) {
      setSlow(false);
      return undefined;
    }
    const timer = setTimeout(() => setSlow(true), STILL_SAVING_AFTER_MS);
    return () => clearTimeout(timer);
  }, [show]);

  if (!show) return null;

  return (
    <div
      role="alertdialog"
      aria-busy="true"
      aria-live="assertive"
      style={{
        position: 'fixed', inset: 0, zIndex: 9999,
        background: 'rgba(15, 23, 42, 0.45)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        cursor: 'wait'
      }}
    >
      <div style={{
        background: 'white', borderRadius: '1rem', padding: '2rem 2.5rem',
        boxShadow: '0 20px 40px rgba(15, 23, 42, 0.25)', textAlign: 'center',
        minWidth: '280px', maxWidth: '90vw'
      }}>
        <div className="saving-overlay-spinner" style={{
          width: '48px', height: '48px', margin: '0 auto 1rem',
          border: '5px solid #e2e8f0', borderTopColor: '#3b82f6', borderRadius: '50%'
        }} />
        <div style={{ fontWeight: 700, fontSize: '1.125rem', color: '#0f172a' }}>{message}</div>
        <div style={{ marginTop: '0.5rem', fontSize: '0.875rem', color: slow ? '#b45309' : '#64748b' }}>
          {slow
            ? 'Still saving... please do not close or refresh the page.'
            : 'Please do not close or refresh the page.'}
        </div>
      </div>
      <style>{`
        @keyframes saving-overlay-spin { to { transform: rotate(360deg); } }
        .saving-overlay-spinner { animation: saving-overlay-spin 0.8s linear infinite; }
      `}</style>
    </div>
  );
}
