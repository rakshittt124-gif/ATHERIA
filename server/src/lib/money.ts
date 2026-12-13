/**
 * Split a gross amount (paise) into therapist payout and platform fee.
 * The fee is rounded to the nearest paisa; the payout is the exact remainder so the two always sum to gross.
 */
export function splitAmount(grossPaise: number, commissionBps: number) {
  if (!Number.isInteger(grossPaise) || grossPaise < 0) throw new Error('grossPaise must be a non-negative integer');
  const platformFee = Math.round((grossPaise * commissionBps) / 10_000);
  return { platformFeePaise: platformFee, therapistPayoutPaise: grossPaise - platformFee };
}

export const rupees = (paise: number) => (paise / 100).toFixed(2);
