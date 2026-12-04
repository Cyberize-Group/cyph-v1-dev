import { SignedOut } from "@/components/auth/AuthPages";

// Customer feedback (CF-04, S-2): every sign-in page tab reads "<page> · <app> · Pharmacy Books" in both apps.
export const metadata = { title: "Signed out · OwedBook · Pharmacy Books" };

export default function SignedOutPage() {
  return <SignedOut />;
}
