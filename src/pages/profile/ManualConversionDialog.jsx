/* eslint-disable react/prop-types */
import { useState } from 'react';
import { DialogActions, DialogContent } from '@mui/material';
import { SubscriptionDialog } from './SubscriptionControls';
import PlanSection from './PlanSection';
import './design/profile-integration.css';

export default function ManualConversionDialog({ onClose, onChanged, onContactSaved }) {
  const [busy, setBusy] = useState(false);
  const [footer, setFooter] = useState(null);
  return <SubscriptionDialog open title="카드결제로 전환" busy={busy} onClose={onClose} className="profile-billing-modal">
    <DialogContent dividers>
      <PlanSection sectionId="manual-conversion" conversion={{ busy, setBusy, footer }}
        onChanged={onChanged} onContactSaved={onContactSaved} />
    </DialogContent>
    <DialogActions ref={setFooter} sx={{ '&:empty': { display: 'none' } }} />
  </SubscriptionDialog>;
}
