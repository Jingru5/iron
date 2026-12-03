import { useEffect, useState } from 'react';
import { NeonButton } from './NeonButton';

/** Two-tap confirm button (auto-disarms after 3s). */
export function ConfirmButton({
  label,
  confirmLabel,
  onConfirm,
  disabled,
}: {
  label: string;
  confirmLabel: string;
  onConfirm: () => void;
  disabled?: boolean;
}) {
  const [armed, setArmed] = useState(false);

  useEffect(() => {
    if (!armed) return;
    const id = setTimeout(() => setArmed(false), 3000);
    return () => clearTimeout(id);
  }, [armed]);

  return (
    <NeonButton
      label={armed ? confirmLabel : label}
      variant={armed ? 'pink' : 'ghost'}
      disabled={disabled}
      onPress={() => {
        if (armed) {
          setArmed(false);
          onConfirm();
        } else {
          setArmed(true);
        }
      }}
    />
  );
}
