import { useState, useCallback } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Heart, IndianRupee, Loader2, HandCoins, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { AppLayout } from "@/components/layout/AppLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { donationApi } from "@/lib/api";
import { friendlyErrorText } from "@/lib/errors";
import { ErrorState } from "@/components/ui/error-state";
import { EmptyState } from "@/components/ui/empty-state";
import { DonationHistorySkeleton, DonationRow } from "@/components/donate/DonationHistory";
import { useAuth } from "@/context/AuthContext";
import { cn } from "@/lib/utils";

declare global {
  interface Window {
    Razorpay: new (options: RazorpayOptions) => RazorpayInstance;
  }
}

interface RazorpayOptions {
  key: string;
  amount: number;
  currency: string;
  order_id: string;
  name: string;
  description: string;
  prefill?: { name?: string; email?: string; contact?: string };
  theme?: { color?: string };
  handler: (response: { razorpay_payment_id: string; razorpay_order_id: string; razorpay_signature: string }) => void;
  modal?: { ondismiss?: () => void };
}

interface RazorpayInstance {
  open(): void;
}

const PRESET_AMOUNTS = [51, 101, 251, 501, 1001, 2001];

function loadRazorpayScript(): Promise<void> {
  return new Promise((resolve, reject) => {
    if (window.Razorpay) return resolve();
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Failed to load payment gateway"));
    document.head.appendChild(script);
  });
}

export default function Donate() {
  const { user } = useAuth();
  const qc = useQueryClient();

  const [selectedPreset, setSelectedPreset] = useState<number | null>(null);
  const [customAmount, setCustomAmount] = useState("");
  const [notes, setNotes] = useState("");
  const [paying, setPaying] = useState(false);

  const configQuery = useQuery({
    queryKey: ["donation", "config"],
    queryFn: donationApi.config,
  });
  const config = configQuery.data;
  const configLoading = configQuery.isLoading;

  const historyQuery = useQuery({
    queryKey: ["donation", "my"],
    queryFn: () => donationApi.myDonations({ size: 20 }),
  });
  const myDonations = historyQuery.data;

  const verifyMutation = useMutation({
    mutationFn: donationApi.verifyPayment,
    onSuccess: () => {
      toast.success("Thank you for your donation! Your support means a lot.");
      qc.invalidateQueries({ queryKey: ["donation", "my"] });
      setSelectedPreset(null);
      setCustomAmount("");
      setNotes("");
    },
    onError: (err) =>
      toast.error(`Payment verification failed. Please contact support. ${friendlyErrorText(err)}`),
  });

  const amountRupees = (() => {
    if (selectedPreset !== null) return selectedPreset;
    const parsed = parseFloat(customAmount.replace(/,/g, ""));
    return isNaN(parsed) ? 0 : parsed;
  })();
  const amountPaise = Math.round(amountRupees * 100);

  const minRupees = config ? config.minAmountPaise / 100 : 0;
  const maxRupees = config ? config.maxAmountPaise / 100 : 0;
  const presets = config ? PRESET_AMOUNTS.filter((a) => a >= minRupees && a <= maxRupees) : [];

  const amountValid = !!config && amountRupees >= minRupees && amountRupees <= maxRupees && amountRupees > 0;
  const canDonate = !!config?.enabled && !!config.keyId && amountValid && !paying;

  const handleDonate = useCallback(async () => {
    if (!canDonate || !config) return;
    setPaying(true);
    try {
      await loadRazorpayScript();
      const order = await donationApi.createOrder(amountPaise, notes || undefined);
      const rzp = new window.Razorpay({
        key: order.keyId,
        amount: order.amountPaise,
        currency: order.currency,
        order_id: order.orderId,
        name: "Samaj Community",
        description: "Community Donation",
        prefill: {
          name: (user?.metadata?.name as string) ?? undefined,
          contact: user?.phone ?? undefined,
        },
        theme: { color: "#7e1a33" },
        handler: async (response) => {
          try {
            await verifyMutation.mutateAsync({
              razorpayOrderId: response.razorpay_order_id,
              razorpayPaymentId: response.razorpay_payment_id,
              razorpaySignature: response.razorpay_signature,
              notes: notes || undefined,
            });
          } catch {
            // onError of the mutation already shows the failure toast
          } finally {
            setPaying(false);
          }
        },
        modal: {
          ondismiss: () => {
            setPaying(false);
            toast.info("Payment cancelled");
          },
        },
      });
      rzp.open();
    } catch (err) {
      setPaying(false);
      toast.error(friendlyErrorText(err));
    }
  }, [canDonate, config, amountPaise, notes, user, verifyMutation]);

  return (
    <AppLayout
      title="Donate"
      pullToRefresh={async () => {
        await Promise.all([configQuery.refetch(), historyQuery.refetch()]);
      }}
    >
      <div className="mx-auto w-full max-w-2xl space-y-6 p-4 md:p-6">
        <section className="rounded-2xl bg-gradient-primary p-6 text-center text-primary-foreground shadow-card">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-secondary text-secondary-foreground">
            <HandCoins className="h-7 w-7" aria-hidden="true" />
          </div>
          <h1 className="text-2xl font-bold">Support Our Samaj</h1>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed opacity-90">
            Your contribution helps us maintain and grow this platform for our entire community.
          </p>
        </section>

        <section aria-labelledby="donate-amount-h" className="rounded-2xl border border-border/70 bg-card p-4 shadow-card md:p-5">
          <h2 id="donate-amount-h" className="mb-4 flex items-center gap-2 text-lg font-semibold">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <IndianRupee className="h-5 w-5" aria-hidden="true" />
            </span>
            Choose amount
          </h2>

          {configLoading ? (
            <div className="space-y-4" aria-hidden="true">
              <div className="grid grid-cols-3 gap-3">
                {[1, 2, 3, 4, 5, 6].map((i) => <Skeleton key={i} className="h-12 rounded-xl" />)}
              </div>
              <Skeleton className="h-12 rounded-xl" />
              <Skeleton className="h-24 rounded-xl" />
              <Skeleton className="h-12 rounded-xl" />
            </div>
          ) : configQuery.isError ? (
            <ErrorState compact error={configQuery.error} onRetry={() => configQuery.refetch()} retrying={configQuery.isRefetching} />
          ) : !config?.enabled ? (
            <EmptyState
              icon={<Heart className="h-8 w-8 text-primary" />}
              title="Donations are not available right now"
              description="Please check back later."
              className="py-8"
            />
          ) : (
            <div className="space-y-5">
              {presets.length > 0 && (
                <div role="radiogroup" aria-label="Quick amounts" className="grid grid-cols-3 gap-3">
                  {presets.map((amount) => {
                    const active = selectedPreset === amount;
                    return (
                      <button
                        key={amount}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => {
                          setSelectedPreset(amount);
                          setCustomAmount("");
                        }}
                        className={cn(
                          "press min-h-[48px] select-none rounded-xl border text-base font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                          active ? "border-primary bg-primary text-primary-foreground shadow-sm" : "border-border bg-card text-foreground",
                        )}
                      >
                        ₹{amount.toLocaleString("en-IN")}
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="space-y-2">
                <Label htmlFor="custom-amount">Or enter your own amount (₹)</Label>
                <div className="relative">
                  <IndianRupee className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                  <Input
                    id="custom-amount"
                    type="number"
                    inputMode="numeric"
                    min={minRupees}
                    max={maxRupees}
                    step="1"
                    value={customAmount}
                    onChange={(e) => {
                      setCustomAmount(e.target.value);
                      setSelectedPreset(null);
                    }}
                    placeholder={`${minRupees.toLocaleString("en-IN")} to ${maxRupees.toLocaleString("en-IN")}`}
                    aria-invalid={amountRupees > 0 && !amountValid}
                    className="pl-10"
                  />
                </div>
                {amountRupees > 0 && !amountValid ? (
                  <p role="alert" className="text-sm text-destructive">
                    Amount must be between ₹{minRupees.toLocaleString("en-IN")} and ₹{maxRupees.toLocaleString("en-IN")}.
                  </p>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    Minimum ₹{minRupees.toLocaleString("en-IN")}, maximum ₹{maxRupees.toLocaleString("en-IN")}.
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="notes">Message (optional)</Label>
                <Textarea
                  id="notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g. In memory of a loved one"
                  maxLength={500}
                  rows={3}
                />
                <p className="text-right text-xs tabular-nums text-muted-foreground">{notes.length}/500</p>
              </div>

              <div className="space-y-3 border-t border-border pt-4">
                {amountValid && (
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">Donation amount</span>
                    <span className="text-xl font-bold text-success">₹{amountRupees.toLocaleString("en-IN")}</span>
                  </div>
                )}
                <Button onClick={handleDonate} disabled={!canDonate} size="lg" className="press h-12 w-full gap-2 text-base" aria-busy={paying}>
                  {paying ? <Loader2 className="h-5 w-5 animate-spin" /> : <Heart className="h-5 w-5" />}
                  {paying ? "Processing..." : `Donate${amountValid ? ` ₹${amountRupees.toLocaleString("en-IN")}` : ""}`}
                </Button>
                {!config.keyId && (
                  <p className="text-center text-sm text-muted-foreground">Payment gateway is not configured yet.</p>
                )}
                {config.keyId && (
                  <p className="flex items-center justify-center gap-1.5 text-center text-xs text-muted-foreground">
                    <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                    Payments are processed securely by Razorpay.
                  </p>
                )}
              </div>
            </div>
          )}
        </section>

        <section aria-labelledby="donate-history-h" className="space-y-3">
          <h2 id="donate-history-h" className="px-1 text-lg font-semibold">Your donation history</h2>
          {historyQuery.isLoading ? (
            <DonationHistorySkeleton />
          ) : historyQuery.isError ? (
            <ErrorState compact error={historyQuery.error} onRetry={() => historyQuery.refetch()} retrying={historyQuery.isRefetching} />
          ) : !myDonations?.content.length ? (
            <EmptyState
              icon="heart"
              title="No donations yet"
              description="Your contributions will appear here after you donate."
              className="py-8"
            />
          ) : (
            <ul className="space-y-3">
              {myDonations.content.map((d) => <DonationRow key={d.id} d={d} />)}
            </ul>
          )}
        </section>
      </div>
    </AppLayout>
  );
}
