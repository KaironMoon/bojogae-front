/* eslint-disable react/prop-types */
import { Button } from '@mui/material';
import { showActionHint } from '@/components/action-guidance';

export default function PaymentAction({ issue, onClick, ...props }) {
  return <Button {...props} data-incomplete={Boolean(issue)}
    onClick={event => {
      if (!issue) return onClick(event);
      event.preventDefault();
      showActionHint(event.currentTarget, issue);
    }} />;
}
