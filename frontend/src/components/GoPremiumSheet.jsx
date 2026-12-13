import { useCallback, useEffect, useState } from "react";
import SubscribeSheet from "./SubscribeSheet.jsx";
import AddCardSheet from "./AddCardSheet.jsx";
import { api } from "../lib/api.js";

// Opens the Premium sheet from anywhere (VR, lessons). Loads the wallet so saved cards show straight away.
export default function GoPremiumSheet({ onClose, onDone }) {
  const [wallet, setWallet] = useState(null);
  const [adding, setAdding] = useState(false);

  const load = useCallback(() => {
    api("/wallet")
      .then(setWallet)
      .catch(() => onClose());
  }, [onClose]);

  useEffect(load, [load]);

  if (!wallet) return null;
  if (adding) {
    return (
      <AddCardSheet
        onClose={() => setAdding(false)}
        onAdded={() => {
          setAdding(false);
          load();
        }}
      />
    );
  }
  return (
    <SubscribeSheet
      balanceCents={wallet.balance_cents}
      cards={wallet.cards}
      premiumUntil={wallet.premium_until}
      onClose={onClose}
      onDone={onDone}
      onAddCard={() => setAdding(true)}
    />
  );
}