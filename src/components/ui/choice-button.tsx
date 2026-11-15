import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

/**
 * Selectable choice / answer option (practice setup choices, answer options).
 * Owns colour, border, focus ring and transition; callers pass layout classes only (min height, text size, gap, direction).
 */
const choiceButtonVariants = cva(
  "flex items-center justify-center rounded-xl border font-medium transition-colors outline-none focus-visible:ring-ring/50 focus-visible:ring-3 disabled:cursor-default",
  {
    variants: {
      variant: {
        default: "border-input bg-secondary text-foreground enabled:hover:bg-accent",
        selected: "border-ring bg-primary/40 text-foreground",
        correct: "border-success bg-success/30 text-foreground ring-success ring-2",
        wrong: "border-destructive bg-destructive/30 text-foreground ring-destructive ring-2",
        dimmed: "border-border bg-secondary/50 text-foreground/50",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

function ChoiceButton({
  className,
  variant,
  type = "button",
  ...props
}: React.ComponentProps<"button"> & VariantProps<typeof choiceButtonVariants>) {
  return (
    <button
      data-slot="choice-button"
      type={type}
      className={cn(choiceButtonVariants({ variant, className }))}
      {...props}
    />
  );
}

export { ChoiceButton, choiceButtonVariants };
