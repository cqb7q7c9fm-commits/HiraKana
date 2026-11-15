import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";

interface SubmitButtonProps {
  pending?: boolean;
  pendingText: string;
  icon: ReactNode;
  children: ReactNode;
}

// The forms submit natively (POST + redirect), so useFormStatus never reports pending; the form passes its own state.
export function SubmitButton({ pending = false, pendingText, icon, children }: SubmitButtonProps) {
  return (
    <Button type="submit" disabled={pending} className="w-full">
      {pending ? (
        <span className="flex items-center gap-2">
          <Spinner />
          {pendingText}
        </span>
      ) : (
        <span className="flex items-center gap-2">
          {icon}
          {children}
        </span>
      )}
    </Button>
  );
}
