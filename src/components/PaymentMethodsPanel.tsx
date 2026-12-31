import React, { useState } from 'react';
import { CreditCard, Lock, Plus, Trash2 } from 'lucide-react';
import { CardBrand, SavedPaymentCard } from '../types';

interface PaymentMethodsPanelProps {
  cards: SavedPaymentCard[];
  onAddCard: (card: Omit<SavedPaymentCard, 'id' | 'addedAt' | 'isDefault'>) => void;
  onRemoveCard: (id: string) => void;
  onSetDefaultCard: (id: string) => void;
  onNotify: (msg: string) => void;
}

function detectCardBrand(digits: string): CardBrand {
  if (/^4/.test(digits)) return 'Visa';
  if (/^(5[1-5]|222[1-9]|22[3-9]|2[3-6]|27[01]|2720)/.test(digits)) return 'Mastercard';
  if (/^3[47]/.test(digits)) return 'Amex';
  if (/^(6011|65|64[4-9])/.test(digits)) return 'Discover';
  return 'Card';
}

function formatCardNumberInput(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 19);
  const brand = detectCardBrand(digits);
  if (brand === 'Amex') {
    const p1 = digits.slice(0, 4);
    const p2 = digits.slice(4, 10);
    const p3 = digits.slice(10, 15);
    return [p1, p2, p3].filter(Boolean).join(' ');
  }
  return digits.replace(/(.{4})/g, '$1 ').trim();
}

function passesLuhnCheck(digits: string): boolean {
  if (digits.length < 13 || digits.length > 19) return false;
  let sum = 0;
  let shouldDouble = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let d = Number(digits[i]);
    if (shouldDouble) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
    shouldDouble = !shouldDouble;
  }
  return sum % 10 === 0;
}

function formatExpiryInput(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 4);
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)}/${digits.slice(2)}`;
}

export function PaymentMethodsPanel({
  cards,
  onAddCard,
  onRemoveCard,
  onSetDefaultCard,
  onNotify,
}: PaymentMethodsPanelProps) {
  const [showForm, setShowForm] = useState(cards.length === 0);
  const [cardholderName, setCardholderName] = useState('');
  const [cardNumber, setCardNumber] = useState('');
  const [expiry, setExpiry] = useState('');
  const [cvv, setCvv] = useState('');
  const [billingPostal, setBillingPostal] = useState('');
  const [error, setError] = useState<string | null>(null);

  const digits = cardNumber.replace(/\D/g, '');
  const detectedBrand = digits.length >= 1 ? detectCardBrand(digits) : null;
  const expectedCvvLen = detectedBrand === 'Amex' ? 4 : 3;

  const clearSensitiveInputs = () => {
    setCardNumber('');
    setCvv('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedName = cardholderName.trim().slice(0, 80);
    if (trimmedName.length < 2) {
      setError('Enter the cardholder name as printed on the card.');
      return;
    }

    if (!passesLuhnCheck(digits)) {
      setError('Enter a valid card number.');
      return;
    }

    const expMatch = /^(\d{2})\/(\d{2})$/.exec(expiry.trim());
    if (!expMatch) {
      setError('Enter expiration date as MM/YY.');
      return;
    }
    const expMonthNum = Number(expMatch[1]);
    const expYearFull = 2000 + Number(expMatch[2]);
    if (expMonthNum < 1 || expMonthNum > 12) {
      setError('Expiration month must be between 01 and 12.');
      return;
    }
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth() + 1;
    if (expYearFull < currentYear || (expYearFull === currentYear && expMonthNum < currentMonth)) {
      setError('This card is expired.');
      return;
    }

    const cvvDigits = cvv.replace(/\D/g, '');
    if (cvvDigits.length < 3 || cvvDigits.length > 4) {
      setError(`Enter a ${expectedCvvLen}-digit security code.`);
      return;
    }

    const brand = detectCardBrand(digits);
    const last4 = digits.slice(-4);
    const sanitizedPostal = billingPostal.trim().slice(0, 16);

    // Store strictly non-sensitive display metadata only; full number & CVV are discarded immediately.
    onAddCard({
      brand,
      last4,
      expMonth: expMatch[1],
      expYear: expMatch[2],
      cardholderName: trimmedName,
      billingPostal: sanitizedPostal,
    });

    clearSensitiveInputs();
    setCardholderName('');
    setExpiry('');
    setBillingPostal('');
    setShowForm(false);
    onNotify(`Saved ${brand} ending in ${last4}.`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#232934] pb-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs text-[#98A2B3]">
            <CreditCard className="h-4 w-4 text-[#F1F4F8]" />
            <span>{cards.length === 0 ? 'No card saved' : `${cards.length} saved`}</span>
            <span aria-hidden="true">·</span>
            <span>Jamiestra Studio stays free</span>
          </div>
          <h2 className="text-xl font-semibold text-[#F1F4F8]">Payment Card</h2>
          <p className="text-xs text-[#98A2B3]">
            Save a billing card display profile for creator account preferences.
          </p>
        </div>

        {!showForm && (
          <button
            type="button"
            onClick={() => {
              setError(null);
              setShowForm(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#E53935] px-4 py-2 text-xs font-semibold text-white hover:bg-[#C62828] whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Card
          </button>
        )}
      </div>

      {/* Saved Cards List */}
      {cards.length > 0 && (
        <div className="space-y-3">
          {cards.map((card) => (
            <div
              key={card.id}
              className="rounded-lg border border-[#232934] bg-[#0E1116] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="flex h-10 w-14 shrink-0 items-center justify-center rounded border border-[#2C3442] bg-[#171B22] font-mono text-[11px] font-semibold text-[#F1F4F8]">
                  {card.brand.toUpperCase()}
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-[#F1F4F8]">
                    <span className="font-mono tabular-nums">
                      •••• •••• •••• {card.last4}
                    </span>
                    {card.isDefault && (
                      <>
                        <span aria-hidden="true" className="text-[#475467]">·</span>
                        <span className="text-xs font-medium text-[#86EFAC]">Default</span>
                      </>
                    )}
                  </div>
                  <div className="text-xs text-[#98A2B3] truncate font-mono tabular-nums">
                    {card.cardholderName} · Exp {card.expMonth}/{card.expYear}
                    {card.billingPostal ? ` · ${card.billingPostal}` : ''}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {!card.isDefault && (
                  <button
                    type="button"
                    onClick={() => {
                      onSetDefaultCard(card.id);
                      onNotify(`Set ${card.brand} ending in ${card.last4} as default.`);
                    }}
                    className="px-3 py-1.5 text-xs font-medium rounded border border-[#2C3442] bg-[#171B22] text-[#F1F4F8] hover:bg-[#232934] whitespace-nowrap"
                  >
                    Set Default
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    onRemoveCard(card.id);
                    onNotify(`Removed ${card.brand} ending in ${card.last4}.`);
                  }}
                  aria-label={`Remove ${card.brand} ending in ${card.last4}`}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded border border-[#2C3442] bg-[#111419] text-[#FCA5A5] hover:bg-[#E53935]/15 whitespace-nowrap"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Remove
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add Card Form */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          autoComplete="off"
          className="rounded-lg border border-[#232934] bg-[#0E1116] p-5 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-[#F1F4F8]">Add Payment Card</h3>
            {detectedBrand && (
              <span className="font-mono text-xs text-[#98A2B3]">{detectedBrand}</span>
            )}
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[#98A2B3]" htmlFor="pm-holder">
              Cardholder Name
            </label>
            <input
              id="pm-holder"
              type="text"
              required
              maxLength={80}
              value={cardholderName}
              onChange={(e) => setCardholderName(e.target.value)}
              placeholder="Djamila Djibril"
              className="w-full rounded-md border border-[#2C3442] bg-[#0B0D10] px-3 py-2 text-xs text-[#F1F4F8]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[#98A2B3]" htmlFor="pm-number">
              Card Number
            </label>
            <input
              id="pm-number"
              type="text"
              inputMode="numeric"
              required
              maxLength={23}
              value={cardNumber}
              onChange={(e) => setCardNumber(formatCardNumberInput(e.target.value))}
              placeholder="4532 •••• •••• 0366"
              className="w-full rounded-md border border-[#2C3442] bg-[#0B0D10] px-3 py-2 text-xs font-mono tracking-wider text-[#F1F4F8]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#98A2B3]" htmlFor="pm-expiry">
                Expiry (MM/YY)
              </label>
              <input
                id="pm-expiry"
                type="text"
                inputMode="numeric"
                required
                maxLength={5}
                value={expiry}
                onChange={(e) => setExpiry(formatExpiryInput(e.target.value))}
                placeholder="08/29"
                className="w-full rounded-md border border-[#2C3442] bg-[#0B0D10] px-3 py-2 text-xs font-mono tabular-nums text-[#F1F4F8]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#98A2B3]" htmlFor="pm-cvv">
                Security Code
              </label>
              <input
                id="pm-cvv"
                type="password"
                inputMode="numeric"
                required
                maxLength={4}
                value={cvv}
                onChange={(e) => setCvv(e.target.value.replace(/\D/g, '').slice(0, 4))}
                placeholder={expectedCvvLen === 4 ? '1234' : '123'}
                className="w-full rounded-md border border-[#2C3442] bg-[#0B0D10] px-3 py-2 text-xs font-mono tracking-widest text-[#F1F4F8]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#98A2B3]" htmlFor="pm-postal">
                Billing ZIP / Postal
              </label>
              <input
                id="pm-postal"
                type="text"
                maxLength={16}
                value={billingPostal}
                onChange={(e) => setBillingPostal(e.target.value)}
                placeholder="Optional"
                className="w-full rounded-md border border-[#2C3442] bg-[#0B0D10] px-3 py-2 text-xs text-[#F1F4F8]"
              />
            </div>
          </div>

          {error && (
            <p role="alert" className="text-xs text-[#FCA5A5]">
              {error}
            </p>
          )}

          <div className="flex items-start gap-2 rounded-md border border-[#232934] bg-[#0B0D10] p-3 text-[11px] text-[#98A2B3] leading-relaxed">
            <Lock className="h-3.5 w-3.5 text-[#86EFAC] shrink-0 mt-0.5" />
            <span>
              For your protection, only the card brand, last 4 digits, expiration date, and name are saved on this device. Full card numbers and security codes are cleared right away and never stored or sent to any server.
            </span>
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            {cards.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  clearSensitiveInputs();
                  setError(null);
                  setShowForm(false);
                }}
                className="px-3.5 py-2 text-xs font-medium rounded-md text-[#98A2B3] hover:text-[#F1F4F8]"
              >
                Cancel
              </button>
            )}
            <button
              type="submit"
              className="rounded-md bg-[#F1F4F8] px-4 py-2 text-xs font-semibold text-[#0B0D10] hover:bg-white"
            >
              Save Card
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
