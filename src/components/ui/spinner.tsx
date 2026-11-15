import * as React from "react";

import { cn } from "@/lib/utils";

/** Small loading spinner for buttons; decorative (the button text carries the meaning). Uses the button foreground token. */
function Spinner({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="spinner"
      aria-hidden="true"
      className={cn(
        "border-primary-foreground/30 border-t-primary-foreground size-4 animate-spin rounded-full border-2",
        className,
      )}
      {...props}
    />
  );
}

export { Spinner };
